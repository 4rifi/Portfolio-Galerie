import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

const root = resolve(import.meta.dirname, "..");
const galleryUrl = "http://127.0.0.1:3210";
const monitorUrl = "http://127.0.0.1:3215/monitor/status";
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

async function publish(page, title) {
  await page.goto(galleryUrl + "/hochladen");
  await page.getByRole("heading", { name: "Website hochladen", exact: true }).waitFor();
  await page.getByLabel("Website-Ordner auswählen").setInputFiles(folder);
  await page.getByText("Dateien im Ordner · 3", { exact: true }).waitFor();
  await page.getByLabel("Titel", { exact: true }).fill(title);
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
}

const activePorts = await Promise.all(
  Array.from({ length: 7 }, (_, index) => 3210 + index)
    .map(async (port) => await request("http://127.0.0.1:" + port + "/actuator/health").then(() => port, () => null)),
);
assert.ok(activePorts.every((port) => port === null), "Stop running gallery services before starting the isolated check.");

const data = await mkdtemp(join(tmpdir(), "portfolio-gallery-check-"));
const environment = { ...process.env, GALLERY_DATA_DIR: data };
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

  const title = "Orbit Studio Local Check";
  const detailUrl = await publish(page, title);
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
  assert.match(directUrl, /^http:\/\/127\.0\.0\.1:3213\/sites\/[a-f0-9-]+\/$/);
  assert.ok((await request(directUrl)).ok, "The direct website link responds.");
  await checkRenderedPreview(page, title, detailUrl);
  await page.goto(galleryUrl);
  const wall = page.getByRole("group", { name: "Galeriewand" });
  const wallPreview = previewLink(wall, title);
  const image = wallPreview.locator("img");
  await page.mouse.move(0, 0);
  assert.equal(await image.evaluate((node) => getComputedStyle(node).filter), "grayscale(1)");
  await wallPreview.hover();
  assert.equal(await image.evaluate((node) => getComputedStyle(node).filter), "none");

  await stop(preview);
  await waitForServices("DOWN");
  const recoveryTitle = "Orbit Studio Recovery Check";
  const recoveryUrl = await publish(page, recoveryTitle);
  await page.getByRole("link", { name: "Zur Galerie" }).click();
  const recoveryCard = previewLink(page, recoveryTitle);
  await recoveryCard.getByText("Live-Vorschau öffnen", { exact: true }).waitFor();
  await recoveryCard.click();
  await page.frameLocator("iframe").getByRole("link", { name: "Selected work", exact: true }).waitFor();

  preview = start("services/preview/server.mjs");
  await waitForServices("UP");
  await checkRenderedPreview(page, recoveryTitle, recoveryUrl);
  await page.goto(detailUrl);
  await page.getByRole("heading", { name: title, exact: true }).waitFor();
  console.log("Local stack verified: seven services, actual loading, folder upload, detail reload, links, clipboard, rendering, preview outage, monitoring and recovery.");
} finally {
  await browser?.close();
  await Promise.all([stop(preview), stop(stack)]);
  await rm(data, { recursive: true, force: true });
}
