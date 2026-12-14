import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import examples from "../examples/catalog.json" with { type: "json" };

const output = resolve(import.meta.dirname, "../frontend/public/studio/images");
const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };

export async function captureReview(origin) {
  const entries = await (await fetch(origin + "/api/portfolios")).json();
  assert.deepEqual(entries.map((item) => item.title).sort(), examples.map((item) => item.title).sort());
  for (const entry of entries) {
    const response = await fetch(origin + "/api/previews/" + entry.siteId + ".png");
    assert.ok(response.ok, "Render failed for " + entry.title);
    await response.arrayBuffer();
  }
  await mkdir(output, { recursive: true });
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
    await page.goto(origin);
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
  } finally {
    await browser.close();
  }
}
