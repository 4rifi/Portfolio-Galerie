import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { checkAccess } from "./check-access.mjs";
import { checkDashboard } from "./check-dashboard.mjs";
import examples from "../examples/catalog.json" with { type: "json" };

const output = resolve(import.meta.dirname, "../frontend/public/studio/images");
const docs = resolve(import.meta.dirname, "../docs/design/studio");
const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };

async function verifyLink(page, origin, url) {
  await page.goto(origin + "/hochladen");
  await page.getByLabel("Website-URL").fill(url);
  await page.getByRole("button", { name: "Vorschau laden" }).click();
  await page.getByText("Bereit", { exact: true }).waitFor({ timeout: 25_000 });
  const preview = page.locator(".draft-frame img");
  assert.deepEqual(await preview.evaluate(async (image) => {
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  }), [1280, 800]);
  const title = await page.locator(".draft-caption strong").textContent();
  await page.getByRole("button", { name: "Portfolio veröffentlichen" }).click();
  await page.getByRole("heading", { level: 1, name: title, exact: true }).waitFor();
  const direct = page.getByRole("link", { name: "Website öffnen" });
  assert.equal(await direct.getAttribute("href"), new URL(url).href);
  await page.reload();
  await page.locator("iframe, .linked-picture").waitFor();
  if (await page.locator("iframe").count()) {
    await page.frameLocator("iframe").locator("body").waitFor({ timeout: 20_000 });
    await page.getByRole("button", { name: "Vorschaubild anzeigen" }).click();
    await page.locator(".linked-picture img").waitFor();
    console.log("Verified linked website: form, live frame and picture after reload.");
  } else {
    assert.equal(await page.locator(".linked-picture").getAttribute("href"), new URL(url).href);
    console.log("Verified linked website: form, restricted frame and direct link after reload.");
  }
}

export async function captureReview(origin, checkUrl) {
  const entries = await (await fetch(origin + "/api/portfolios")).json();
  assert.deepEqual(entries.map((item) => item.title).sort(), examples.map((item) => item.title).sort());
  for (const entry of entries) {
    const response = await fetch(origin + "/api/previews/" + entry.siteId + ".png");
    assert.ok(response.ok, "Render failed for " + entry.title);
    await response.arrayBuffer();
  }
  await checkAccess(origin, entries[0]);
  await mkdir(output, { recursive: true });
  await mkdir(docs, { recursive: true });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: desktop, reducedMotion: "reduce" });
    page.setDefaultTimeout(12_000);
    const shot = async (name, fullPage = false) => {
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map((image) => image.decode()));
      });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "Overflow on " + name);
      await page.screenshot({ path: resolve(output, name + ".jpg"), type: "jpeg", quality: 91, fullPage });
      console.log("Captured " + name);
    };
    // Pause the real response so the loading copy can be reviewed on a fast connection.
    const pending = Promise.withResolvers();
    await page.route(origin + "/api/portfolios", async (route) => {
      await pending.promise;
      await route.continue();
    }, { times: 1 });
    try {
      await page.goto(origin, { waitUntil: "domcontentloaded" });
      await page.getByText("Getting the gallery ready…").waitFor();
      await page.locator(".intro-track").hover();
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: resolve(docs, "intro.jpg"), type: "jpeg", quality: 90 });
    } finally {
      pending.resolve();
    }
    await page.mouse.move(0, 0);
    await page.locator(".wall-frame").first().waitFor();
    await shot("01-eingang");
    await page.locator(".wall-frame").first().hover();
    await shot("02-farbe");
    await page.getByRole("link", { name: "Galerie öffnen" }).click();
    await page.locator(".portfolio-card").first().waitFor();
    await page.mouse.move(0, 0);
    await shot("03-galerie", true);
    await page.getByRole("button", { name: "Kompaktes Raster" }).click();
    await page.getByRole("button", { name: "Suche", exact: true }).click();
    await page.getByRole("button", { name: "Orbit Studio merken" }).click();
    await page.locator(".card-trigger").last().hover();
    await shot("04-werkzeuge");
    await page.getByRole("link", { name: "Live-Vorschau von Orbit Studio öffnen" }).click();
    await page.frameLocator("iframe").getByRole("link", { name: "Selected work" }).waitFor();
    await page.mouse.move(0, 0);
    await shot("05-website", true);
    await page.getByRole("button", { name: "Smartphone-Ansicht" }).click();
    await shot("06-smartphone");
    const login = await page.request.post(origin + "/api/auth/demo", {
      headers: { origin, "x-gallery-action": "1" }, data: { account: "creator" },
    });
    assert.ok(login.ok());
    await page.goto(origin + "/hochladen");
    await page.getByLabel("Website-URL").fill("mein-portfolio.example");
    await page.getByLabel("Website-URL").blur();
    await shot("07-url");
    await page.getByRole("button", { name: "Ordner", exact: true }).click();
    await page.getByLabel("Website-Ordner auswählen").setInputFiles(resolve(import.meta.dirname, "../examples/orbit"));
    await page.getByLabel("Titel", { exact: true }).fill("Orbit Studio");
    await page.getByRole("button", { name: "Vorschau laden" }).click();
    await page.getByText("Bereit", { exact: true }).waitFor();
    await page.locator(".draft-frame").hover();
    await shot("08-ordner");
    await page.mouse.move(0, 0);
    await page.setViewportSize(mobile);
    await page.goto(origin);
    await page.locator(".wall-frame").first().waitFor();
    await shot("09-mobil", true);
    await page.goto(origin + "/galerie");
    await page.locator(".portfolio-card").first().waitFor();
    await shot("10-mobil-galerie", true);
    await page.goto(origin + "/hochladen");
    await page.getByLabel("Website-URL").waitFor();
    await shot("11-mobil-url", true);
    await checkDashboard(page, origin, "Orbit Studio", shot);
    await page.setViewportSize(mobile);
    await page.goto(origin + "/studio/index.html");
    await page.getByRole("heading", { name: "Galeriewand" }).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.setViewportSize(desktop);
    await page.getByRole("button", { name: "Weiter" }).click();
    await page.mouse.move(0, 0);
    await page.locator("#image").evaluate((image) => image.decode());
    await page.screenshot({ path: resolve(docs, "feedback.jpg"), type: "jpeg", quality: 90 });
    // External checks are opt-in. Only the bundled examples are captured for publication.
    if (checkUrl) await verifyLink(page, origin, checkUrl);
  } finally {
    await browser.close();
  }
}
