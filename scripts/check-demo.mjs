import assert from "node:assert/strict";
import { chromium } from "playwright";

const url = process.env.DEMO_URL;
if (!url) throw new Error("Set DEMO_URL to the published or locally served demo.");

const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: "reduce",
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForFunction(() => {
    const previews = [...document.querySelectorAll(".portfolio-grid img")];
    return previews.length === 3 && previews.every((image) => image.complete && image.naturalWidth > 0);
  });

  const orbit = page.getByRole("button", { name: "Live-Vorschau von Orbit Studio öffnen" });
  const image = orbit.locator("img");
  assert.equal(await image.evaluate((node) => getComputedStyle(node).filter), "grayscale(1)");
  await orbit.hover();
  assert.equal(await image.evaluate((node) => getComputedStyle(node).filter), "none");

  const search = page.getByRole("searchbox", { name: "Portfolios suchen" });
  await search.waitFor({ state: "hidden" });
  const searchToggle = page.getByRole("button", { name: /^Suche/ });
  await searchToggle.click();
  await search.fill("Signal");
  await orbit.waitFor({ state: "hidden" });
  await page.getByRole("button", { name: "Live-Vorschau von Signal Works öffnen" }).waitFor();
  await search.fill("");

  await page.getByRole("button", { name: "Minimalistisch", exact: true }).click();
  await orbit.waitFor({ state: "hidden" });
  await page.getByRole("button", { name: "Live-Vorschau von Form und Fläche öffnen" }).waitFor();
  await page.getByRole("button", { name: "Alle", exact: true }).click();
  await searchToggle.click();
  await search.waitFor({ state: "hidden" });

  await orbit.click();
  await page.getByRole("heading", { name: "Orbit Studio", level: 1 }).waitFor();
  assert.equal(await page.getByRole("navigation", { name: "Portfolio-Auswahl" }).count(), 0);
  const orbitFrame = 'iframe[title="Interaktive Vorschau von Orbit Studio"]';
  assert.ok(await page.locator(orbitFrame).evaluate((iframe) => iframe.getBoundingClientRect().width >= iframe.closest("main").clientWidth - 3));
  const frame = page.frameLocator(orbitFrame);
  await frame.getByRole("link", { name: "Selected work", exact: true }).click();
  await frame.getByRole("heading", { name: /Selected\s*work/i }).waitFor();
  await page.getByRole("button", { name: "Prompt kopieren", exact: true }).click();
  await page.getByText("Prompt kopiert.", { exact: true }).waitFor();
  const directUrl = await page.getByRole("link", { name: "Website öffnen" }).getAttribute("href");
  assert.equal(new URL(directUrl, url).href, new URL("demo/sites/orbit/", url).href);

  const back = page.getByRole("button", { name: "Zur Galerie" });
  await back.click();
  await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Live-Vorschau von Orbit Studio öffnen");
  await page.getByRole("button", { name: "Live-Vorschau von Signal Works öffnen" }).click();
  const signal = page.frameLocator('iframe[title="Interaktive Vorschau von Signal Works"]');
  const flip = signal.getByRole("button", { name: "Reverse the colours", exact: true });
  await flip.click();
  assert.equal(await flip.getAttribute("aria-pressed"), "true");

  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await back.click();
  await orbit.waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

  console.log("Demo verified: three screenshots, color on hover, collapsible search and filters, full-width preview, iframe navigation, gallery return, clipboard, direct link, and mobile layout.");
} finally {
  await browser.close();
}
