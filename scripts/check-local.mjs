import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";
import { localOrigin, servicePorts } from "../services/ports.mjs";
import { checkAccess } from "./check-access.mjs";
import { checkDashboard } from "./check-dashboard.mjs";

const root = resolve(import.meta.dirname, "..");
const ports = servicePorts(process.argv.find((arg) => arg.startsWith("--port="))?.slice(7));
const galleryUrl = localOrigin(ports.gateway);
const monitorUrl = localOrigin(ports.monitoring) + "/monitor/status";
const folder = resolve(root, "examples/orbit");
const repositoryUrl = "https://github.com/4rifi/Portfolio-Galerie";
const profileUrl = "https://github.com/4rifi";
const prompt = "Use large typography and a dark background.";

function request(url, method = "GET") {
  return fetch(url, { method, signal: AbortSignal.timeout(1500) });
}

async function waitFor(description, check) {
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (await check().catch(() => false)) return;
    await delay(500);
  }
  throw new Error("Timed out waiting for " + description + ".");
}

async function stop(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const stopped = once(child, "exit", { signal: AbortSignal.timeout(10_000) });
  child.kill("SIGTERM");
  try {
    await stopped;
  } catch (error) {
    child.kill("SIGKILL");
    throw error;
  }
}

async function waitForServices(previewStatus) {
  await waitFor("the local services with Preview-Service " + previewStatus, async () => {
    const response = await request(monitorUrl);
    if (!response.ok) return false;
    const services = await response.json();
    return services.length === 7 && services.every(({ label, status }) =>
      status === (label === "Preview-Service" ? previewStatus : "UP"));
  });
}

function previewLink(page, title) {
  return page.getByRole("link", { name: "Live-Vorschau von " + title + " öffnen", exact: true });
}

async function publish(page, title, tags) {
  await page.goto(galleryUrl + "/hochladen");
  await page.getByRole("heading", { name: "Website hinzufügen", exact: true }).waitFor();
  await page.getByRole("button", { name: "Ordner", exact: true }).click();
  await page.getByLabel("Website-Ordner auswählen").setInputFiles(folder);
  await page.getByText("Dateien im Ordner · 3", { exact: true }).waitFor();
  await page.getByLabel("Titel", { exact: true }).fill(title);
  await page.getByLabel("Tags", { exact: true }).fill(tags);
  await page.locator(".extra-fields summary").click();
  await page.getByLabel("Repository", { exact: true }).fill(repositoryUrl);
  await page.getByLabel("Social-Links", { exact: true }).fill(profileUrl);
  await page.getByLabel("Design-Prompt", { exact: true }).fill(prompt);
  await page.getByRole("button", { name: "Portfolio veröffentlichen", exact: true }).click();
  try {
    await page.waitForURL(/\/galerie\/[a-z0-9-]+$/);
  } catch (error) {
    const message = await page.locator(".upload-form [role=alert]").allTextContents();
    throw new Error("The portfolio was not published. " + message.join(" "), { cause: error });
  }
  await page.getByRole("heading", { name: title, exact: true }).waitFor();
  return page.url();
}

async function checkHover(page, link) {
  const image = link.locator("img");
  await page.mouse.move(0, 0);
  assert.equal(await image.evaluate((node) => getComputedStyle(node).filter), "grayscale(1)");
  await link.hover();
  assert.equal(await image.evaluate((node) => getComputedStyle(node).filter), "none");
}

async function checkFilters(page, title, recoveryTitle) {
  const first = previewLink(page, title);
  const second = previewLink(page, recoveryTitle);
  await first.waitFor();
  await second.waitFor();
  await page.getByRole("button", { name: "Suche", exact: true }).click();
  const search = page.getByRole("searchbox", { name: "Portfolios suchen" });
  await search.fill(recoveryTitle);
  await first.waitFor({ state: "hidden" });
  await second.waitFor();
  await search.fill("");
  await page.getByRole("button", { name: "Interaktiv", exact: true }).click();
  await first.waitFor();
  await second.waitFor({ state: "hidden" });
  await page.getByRole("button", { name: "Alle", exact: true }).click();
  await second.waitFor();
}

async function checkRenderedPreview(page, title, detailUrl) {
  const slug = new URL(detailUrl).pathname.split("/").at(-1);
  const portfolio = await request(galleryUrl + "/api/portfolios/" + slug);
  assert.ok(portfolio.ok, "The published portfolio is available through the gateway.");
  const { siteId } = await portfolio.json();
  await waitFor("the rendered preview for " + title, async () => {
    const response = await request(galleryUrl + "/api/previews/" + siteId + ".png");
    const png = response.ok && response.headers.get("content-type") === "image/png";
    await response.arrayBuffer();
    return png;
  });
  await page.goto(galleryUrl + "/galerie");
  const image = previewLink(page, title).locator("img");
  const dimensions = await image.evaluate(async (element) => {
    await element.decode();
    return [element.naturalWidth, element.naturalHeight];
  });
  assert.deepEqual(dimensions, [1280, 800]);
  await checkHover(page, previewLink(page, title));
  return siteId;
}

async function checkUrlSubmission(page, localSiteId) {
  // Use the real registration and portfolio services. Only the external page and its render are simulated.
  const address = "gallery.example/work?year=2026#project";
  const preview = await page.request.get(galleryUrl + "/api/previews/" + localSiteId + ".png");
  const bytes = await preview.body();
  let policy = "blocked";
  await page.route("**/api/previews/*.json", (route) => policy === "offline"
    ? route.fulfill({ status: 502, json: { detail: "Preview unavailable." } })
    : route.fulfill({ json: { title: "Linked Studio", linked: true, embeddable: policy === "live" } }));
  await page.route("**/api/previews/*.png", (route) => route.fulfill({ contentType: "image/png", body: bytes }));
  await page.route("https://gallery.example/**", (route) => route.fulfill({
    contentType: "text/html", body: "<h1>Linked project</h1>",
  }));

  await page.goto(galleryUrl + "/hochladen");
  await page.getByRole("button", { name: "URL", exact: true, pressed: true }).waitFor();
  const input = page.getByLabel("Website-URL");
  const publish = page.getByRole("button", { name: "Portfolio veröffentlichen" });
  await input.fill("https://127.0.0.1");
  await publish.click();
  await page.getByRole("alert").filter({ hasText: "öffentliche Website" }).waitFor();
  await input.fill(address);
  const registered = page.waitForResponse((response) =>
    response.request().method() === "POST" && response.url() === galleryUrl + "/api/sites");
  await page.getByRole("button", { name: "Vorschau laden" }).click();
  const site = await (await registered).json();
  assert.equal(site.linked, true);
  assert.equal(site.siteUrl, "https://" + address);
  await page.getByText("Bereit", { exact: true }).waitFor();
  await page.getByText(/erlaubt keine Einbettung/).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await publish.click();
  await page.getByRole("heading", { name: "Linked Studio", exact: true }).waitFor();
  const detailPath = new URL(page.url()).pathname.split("/").at(-1);
  const portfolio = await (await request(galleryUrl + "/api/portfolios/" + detailPath)).json();
  assert.equal(portfolio.siteId, site.siteId, "Publishing reuses the prepared site.");
  assert.equal(portfolio.originalUrl, site.siteUrl);
  assert.equal(portfolio.linked, true);
  await page.getByRole("link", { name: /erlaubt keine Einbettung/ }).waitFor();
  assert.equal(await page.locator("iframe").count(), 0);
  assert.equal(await page.getByRole("link", { name: "Website öffnen" }).getAttribute("href"), site.siteUrl);
  await page.getByRole("button", { name: "Galerielink kopieren" }).click();
  await page.getByText("Galerielink kopiert.", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), page.url());

  policy = "live";
  await page.reload();
  await page.frameLocator("iframe").getByRole("heading", { name: "Linked project" }).waitFor();
  assert.equal(await page.locator("iframe").getAttribute("sandbox"), "allow-scripts");
  await page.getByRole("button", { name: "Vorschaubild anzeigen" }).click();
  await page.getByRole("button", { name: "Live-Website anzeigen" }).click();
  await page.frameLocator("iframe").getByRole("heading").waitFor();

  policy = "offline";
  await page.goto(galleryUrl + "/hochladen");
  await input.fill("offline.example");
  await publish.click();
  await page.getByRole("heading", { name: "offline.example", exact: true }).waitFor();
  await page.getByText("Die Vorschau ist gerade nicht verfügbar.").waitFor();
  assert.equal(await page.getByRole("link", { name: "Website öffnen" }).getAttribute("href"), "https://offline.example/");
}

const activePorts = await Promise.all(
  Object.values(ports).map((port) => request(localOrigin(port) + "/actuator/health").then(() => port, () => null)),
);
assert.ok(activePorts.every((port) => port === null), "Choose free ports for the isolated check with --port=3250.");

const data = await mkdtemp(join(tmpdir(), "portfolio-gallery-check-"));
const environment = {
  ...process.env, GALLERY_PORT: String(ports.gateway), GALLERY_DATA_DIR: data,
  PORTFOLIO_URL: localOrigin(ports.portfolio), GALLERY_WEBSITE_ORIGIN: localOrigin(ports.website),
  GALLERY_AUTH_MODE: "demo", GALLERY_SERVICE_KEY: randomBytes(32).toString("hex"),
};
const start = (script, ...args) => spawn(process.execPath, [script, ...args], {
  cwd: root,
  env: environment,
  stdio: "inherit",
});

let stack;
let preview;
let browser;
try {
  stack = start("scripts/dev.mjs", "--production", "--without-preview");
  await waitForServices("DOWN");
  await waitFor("the portfolio API at the gateway", async () => (await request(galleryUrl + "/api/portfolios")).ok);
  await waitFor("the upload API at the gateway", async () => (await request(galleryUrl + "/api/sites", "OPTIONS")).ok);
  preview = start("services/preview/server.mjs");
  await waitForServices("UP");

  browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: "reduce",
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => console.error("Browser error:", error.message));
  page.on("console", (message) => {
    if (message.type() === "error") console.error("Browser console:", message.text());
  });

  const listUrl = galleryUrl + "/api/portfolios";
  const pending = Promise.withResolvers();
  await page.route(listUrl, async (route) => {
    await pending.promise;
    await route.continue();
  });
  try {
    const listRequest = page.waitForRequest(listUrl);
    await page.goto(galleryUrl, { waitUntil: "domcontentloaded" });
    await listRequest;
    await page.getByText("Getting the gallery ready…", { exact: true }).waitFor();
    await page.getByText("Inspire others. Find inspiration.", { exact: true }).waitFor();
  } finally {
    pending.resolve();
  }
  await page.getByRole("link", { name: "Galerie öffnen", exact: true }).waitFor();
  await page.getByText("Inspire others. Find inspiration.", { exact: true }).waitFor({ state: "hidden" });
  await page.unroute(listUrl);

  const signIn = async () => {
    const login = await page.request.post(galleryUrl + "/api/auth/demo", {
      headers: { origin: galleryUrl, "x-gallery-action": "1" }, data: { account: "creator" },
    });
    assert.ok(login.ok());
  };
  await signIn();
  const title = "Orbit Studio Local Check";
  const detailUrl = await publish(page, title, "E2E, Interaktiv");
  await page.reload();
  await page.getByRole("heading", { name: title, exact: true }).waitFor();
  const frame = page.frameLocator("iframe");
  await frame.getByRole("link", { name: "Selected work", exact: true }).click();
  await frame.getByRole("heading", { name: /Selected\s*work/i }).waitFor();
  assert.equal(await page.getByRole("link", { name: "Repository", exact: true }).getAttribute("href"), repositoryUrl);
  assert.equal(await page.getByRole("link", { name: "GitHub", exact: true }).getAttribute("href"), profileUrl);
  await page.getByRole("button", { name: "Prompt kopieren" }).click();
  await page.getByText("Prompt kopiert.", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), prompt);
  const directUrl = await page.getByRole("link", { name: "Website öffnen" }).getAttribute("href");
  const siteId = await checkRenderedPreview(page, title, detailUrl);
  assert.equal(directUrl, localOrigin(ports.website) + "/sites/" + siteId + "/");
  for (const path of ["", "work/", "style.css"]) {
    const file = await request(new URL(path, directUrl));
    assert.equal(file.status, 200, "Hosted file " + path + " is missing.");
    assert.ok((await file.text()).length > 0);
  }
  await checkAccess(galleryUrl, (await (await request(listUrl)).json())[0]);
  await signIn();
  await checkDashboard(page, galleryUrl, title);
  await page.goto(galleryUrl);
  const wall = page.getByRole("group", { name: "Galeriewand" });
  await checkHover(page, previewLink(wall, title));

  await stop(preview);
  await waitForServices("DOWN");
  await page.goto(galleryUrl + "/monitor");
  const previewRow = page.getByRole("row").filter({ hasText: "Preview-Service" });
  await previewRow.getByText("Ausgefallen", { exact: true }).waitFor();
  const recoveryTitle = "Orbit Studio Recovery Check";
  const recoveryUrl = await publish(page, recoveryTitle, "E2E, Recovery");
  await page.getByRole("link", { name: "Zur Galerie" }).click();
  const recoveryCard = previewLink(page, recoveryTitle);
  await recoveryCard.getByText("Live-Vorschau öffnen", { exact: true }).waitFor();
  await recoveryCard.click();
  await page.frameLocator("iframe").getByRole("link", { name: "Selected work", exact: true }).waitFor();

  preview = start("services/preview/server.mjs");
  await waitForServices("UP");
  const recoverySite = await checkRenderedPreview(page, recoveryTitle, recoveryUrl);
  await checkFilters(page, title, recoveryTitle);
  await page.goto(detailUrl);
  await page.getByRole("heading", { name: title, exact: true }).waitFor();
  await checkUrlSubmission(page, recoverySite);
  await page.goto(galleryUrl + "/studio/index.html");
  await page.getByRole("button", { name: "Behalten" }).click();
  await page.getByRole("button", { name: "Weiter" }).click();
  await page.getByLabel("Deine Notiz").fill("Test the hover effect.");
  await page.reload();
  await page.getByRole("button", { name: "Behalten", pressed: true }).waitFor();
  await page.getByRole("button", { name: "Feedback kopieren" }).click();
  await page.getByText(/Feedback kopiert/).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()),
    "Portfolio-Galerie · Feedback\n01 Galeriewand · Behalten\n02 Farbe beim Hover · Test the hover effect.");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  console.log("Local stack verified: seven services, URL and folder submissions, embed states, detail reload, links, clipboard, rendering, preview outage, monitoring and recovery.");
} finally {
  await browser?.close();
  await Promise.all([stop(preview), stop(stack)]);
  await rm(data, { recursive: true, force: true });
}
