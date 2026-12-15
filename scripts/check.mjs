import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

const project = resolve(import.meta.dirname, "..");
const gateway = "http://127.0.0.1:3210";
const orbitFolder = resolve(project, "examples/orbit");
const run = Date.now().toString(36);

async function get(url) {
  return fetch(url, { signal: AbortSignal.timeout(4000) }).catch(() => null);
}

async function until(description, condition, seconds) {
  for (let attempt = 0; attempt < seconds; attempt++) {
    if (await condition()) return;
    await delay(1000);
  }
  throw new Error("Timed out waiting until " + description + ".");
}

async function previewStatus() {
  const response = await get(gateway + "/monitor/status");
  if (!response?.ok) return null;
  return (await response.json()).find((service) => service.label === "Preview-Service")?.status;
}

class SetupError extends Error {}

async function main() {
  await until("the gateway answers", async () => (await get(gateway + "/monitor/status"))?.ok, 20).catch(() => {
    throw new SetupError("Start the gallery with `npm run dev -- --without-preview` first.");
  });
  if ((await get("http://127.0.0.1:3214/actuator/health"))?.ok) {
    throw new SetupError("The preview service is already running. Restart the gallery with `npm run dev -- --without-preview`.");
  }

  const preview = spawn(process.execPath, ["services/preview/server.mjs"], {
    cwd: project,
    env: process.env,
    stdio: ["ignore", "inherit", "inherit"],
  });
  let browser;
  try {
    browser = await chromium.launch();
    await verify(browser, preview);
  } finally {
    await browser?.close();
    if (preview.exitCode === null) preview.kill();
  }
}

async function upload(page, title, details = {}) {
  await page.getByRole("banner").getByRole("button", { name: "Website hochladen", exact: true }).click();
  await page.getByLabel("Website-Ordner auswählen").setInputFiles(orbitFolder);
  await page.getByText("Dateien im Ordner · 3", { exact: true }).waitFor();
  await page.getByLabel("Titel", { exact: true }).fill(title);
  await page.getByLabel("Tags", { exact: true }).fill("E2E, Interaktiv");
  if (details.repositoryUrl) await page.getByLabel("Repository", { exact: true }).fill(details.repositoryUrl);
  if (details.socialLink) await page.getByLabel("Social-Links", { exact: true }).fill(details.socialLink);
  if (details.prompt) await page.getByLabel("Design-Prompt", { exact: true }).fill(details.prompt);
  await page.getByRole("button", { name: "Portfolio veröffentlichen", exact: true }).click();
  await page.getByRole("heading", { name: title, level: 1 }).waitFor();

  const siteUrl = new URL(await page.getByRole("link", { name: "Website öffnen" }).getAttribute("href"));
  const siteId = siteUrl.pathname.split("/")[2];
  assert.equal(siteUrl.href, "http://127.0.0.1:3213/sites/" + siteId + "/");
  return { siteId, siteUrl };
}

async function verify(browser, preview) {
  await until("the gateway routes to the preview service",
    async () => (await get(gateway + "/api/previews/00000000-0000-0000-0000-000000000000.png"))?.status === 404, 30);

  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: "reduce",
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  await page.goto(gateway + "/", { waitUntil: "networkidle" });
  await page.getByRole("banner").getByRole("button", { name: "Website hochladen", exact: true }).waitFor();
  await page.waitForFunction(() => !document.body.innerText.includes("Portfolios werden geladen"));

  const title = "E2E Orbit " + run;
  const { siteId, siteUrl } = await upload(page, title, {
    repositoryUrl: "https://github.com/example/orbit",
    socialLink: "https://www.instagram.com/example",
    prompt: "E2E-Prompt " + run,
  });

  const frame = page.frameLocator('iframe[title="Interaktive Vorschau von ' + title + '"]');
  await frame.getByRole("link", { name: "Selected work", exact: true }).click();
  await frame.getByRole("heading", { name: /Selected\s*work/i }).waitFor();
  await page.getByRole("button", { name: "Prompt kopieren", exact: true }).click();
  await page.getByText("Prompt kopiert.", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "E2E-Prompt " + run);
  await page.getByRole("link", { name: "Repository" }).waitFor();
  await page.getByRole("link", { name: "Instagram" }).waitFor();
  for (const path of ["", "work/", "style.css"]) {
    assert.equal((await get(new URL(path, siteUrl)))?.status, 200, "Hosted file " + path + " is missing.");
  }

  await page.getByRole("button", { name: "Zur Galerie" }).click();
  const card = page.getByRole("button", { name: "Live-Vorschau von " + title + " öffnen" });
  const image = card.locator("img");
  await page.waitForFunction((id) => {
    const node = document.querySelector("#portfolio-" + id + " img");
    return node?.complete && node.naturalWidth > 0;
  }, siteId, { timeout: 30_000 });
  await page.mouse.move(0, 0);
  assert.equal(await image.evaluate((node) => getComputedStyle(node).filter), "grayscale(1)");
  await card.hover();
  assert.equal(await image.evaluate((node) => getComputedStyle(node).filter), "none");

  const searchToggle = page.getByRole("button", { name: /^Suche/ });
  await searchToggle.click();
  await page.getByRole("searchbox", { name: "Portfolios suchen" }).fill(title);
  await page.waitForFunction(() => document.querySelectorAll(".portfolio-card").length === 1);
  await card.waitFor();
  await page.getByRole("searchbox", { name: "Portfolios suchen" }).fill("");
  await page.getByRole("button", { name: "E2E", exact: true }).click();
  await card.waitFor();
  await page.getByRole("button", { name: "Alle", exact: true }).click();
  await searchToggle.click();

  preview.kill();
  await until("monitoring reports the preview service as down", async () => (await previewStatus()) === "DOWN", 20);

  const fallbackTitle = "E2E ohne Vorschau " + run;
  const fallback = await upload(page, fallbackTitle);
  await page.getByRole("button", { name: "Zur Galerie" }).click();
  await page.waitForFunction((id) =>
    document.querySelector("#portfolio-" + id + " .thumbnail-placeholder")?.textContent === "Live-Vorschau öffnen",
  fallback.siteId, { timeout: 15_000 });
  await page.getByRole("button", { name: "Live-Vorschau von " + fallbackTitle + " öffnen" }).click();
  await page.frameLocator('iframe[title="Interaktive Vorschau von ' + fallbackTitle + '"]')
    .getByRole("link", { name: "Selected work", exact: true }).waitFor();

  await page.goto(gateway + "/monitor");
  const previewRow = page.getByRole("row").filter({ hasText: "Preview-Service" });
  await previewRow.getByText("Ausgefallen", { exact: true }).waitFor();

  console.log("Stack verified: upload through the gateway, hosted pages and assets, iframe navigation, clipboard, project links, rendered screenshot with hover color, search and tag filter, and a placeholder with working live preview while the preview service is down.");
}

try {
  await main();
} catch (error) {
  console.error(error instanceof SetupError ? error.message : error);
  process.exitCode = 1;
}
