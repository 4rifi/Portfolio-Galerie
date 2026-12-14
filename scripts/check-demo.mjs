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
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  const welcome = page.locator(".gallery-intro");
  await welcome.waitFor({ state: "visible" });
  assert.equal(await welcome.locator("h1").evaluate((node) => getComputedStyle(node).animationName), "welcome-title");
  await welcome.waitFor({ state: "hidden" });
  const enter = page.getByRole("link", { name: "Galerie öffnen" });
  await enter.hover();
  await page.waitForFunction(() => getComputedStyle(document.querySelector(".landing-actions a")).translate === "0px -2px");
  await page.mouse.down();
  assert.equal(await enter.evaluate((node) => getComputedStyle(node).translate), "0px 1px");
  await page.mouse.move(0, 0);
  await page.mouse.up();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  assert.equal(await welcome.isVisible(), false);
  await page.getByRole("heading", { name: "Portfolio Internet Gallery" }).waitFor();
  assert.equal(await page.getByText("Getting the gallery ready…", { exact: true }).count(), 0);
  assert.equal(await page.getByText("Inspire others. Find inspiration.", { exact: true }).count(), 0);
  await page.waitForFunction(() => {
    const previews = [...document.querySelectorAll(".portfolio-wall img")];
    return previews.length === 3 && previews.every((image) => image.complete && image.naturalWidth > 0);
  });
  const wallOrbit = page.getByRole("group", { name: "Galeriewand" })
    .getByRole("link", { name: "Live-Vorschau von Orbit Studio öffnen" });
  assert.equal(await wallOrbit.locator("img").evaluate((node) => getComputedStyle(node).filter), "grayscale(1)");
  await wallOrbit.hover();
  assert.equal(await wallOrbit.locator("img").evaluate((node) => getComputedStyle(node).filter), "none");
  await page.getByRole("link", { name: "Galerie öffnen" }).click();
  await page.waitForURL(new URL("galerie/", url).href);

  await page.waitForFunction(() => {
    const previews = [...document.querySelectorAll(".portfolio-grid img")];
    return previews.length === 3 && previews.every((image) => image.complete && image.naturalWidth > 0);
  });

  const orbit = page.getByRole("link", { name: "Live-Vorschau von Orbit Studio öffnen" });
  const image = orbit.locator("img");
  assert.equal(await image.evaluate((node) => getComputedStyle(node).filter), "grayscale(1)");
  await orbit.hover();
  assert.equal(await image.evaluate((node) => getComputedStyle(node).filter), "none");

  const saveOrbit = page.getByRole("button", { name: "Orbit Studio merken" });
  await saveOrbit.click();
  await page.reload();
  await page.getByRole("button", { name: "Orbit Studio merken", pressed: true }).waitFor();
  const saved = page.getByRole("button", { name: "Merkliste", exact: true });
  await saved.click();
  assert.equal(await page.locator(".portfolio-card").count(), 1);
  await saveOrbit.click();
  await page.getByRole("heading", { name: "Deine Merkliste ist leer" }).waitFor();
  await page.getByRole("button", { name: "Alle Websites anzeigen" }).click();
  await page.getByRole("button", { name: "Kompaktes Raster" }).click();
  assert.equal(await page.locator(".portfolio-grid").evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length), 3);
  await page.getByRole("button", { name: "Grosse Vorschauen" }).click();

  const search = page.getByRole("searchbox", { name: "Portfolios suchen" });
  await search.waitFor({ state: "hidden" });
  await page.keyboard.press("/");
  await search.waitFor();
  await search.fill("Kein Treffer");
  await page.keyboard.press("Escape");
  await search.waitFor({ state: "hidden" });
  await orbit.waitFor();
  const searchToggle = page.getByRole("button", { name: /^Suche/ });
  await searchToggle.click();
  await search.fill("Signal");
  await orbit.waitFor({ state: "hidden" });
  await page.getByRole("link", { name: "Live-Vorschau von Signal Works öffnen" }).waitFor();
  await search.fill("");

  await page.getByRole("button", { name: "Minimalistisch", exact: true }).click();
  await orbit.waitFor({ state: "hidden" });
  await page.getByRole("link", { name: "Live-Vorschau von Form und Fläche öffnen" }).waitFor();
  await page.getByRole("button", { name: "Alle", exact: true }).click();
  await searchToggle.click();
  await search.waitFor({ state: "hidden" });

  await orbit.click();
  await page.waitForURL(new URL("galerie/orbit/", url).href);
  await page.reload();
  await page.getByRole("heading", { name: "Orbit Studio", level: 1 }).waitFor();
  assert.equal(await page.getByRole("navigation", { name: "Portfolio-Auswahl" }).count(), 0);
  const orbitFrame = 'iframe[title="Interaktive Vorschau von Orbit Studio"]';
  assert.ok(await page.locator(orbitFrame).evaluate((iframe) => iframe.getBoundingClientRect().width >= iframe.closest("main").clientWidth - 3));
  await page.getByRole("button", { name: "Smartphone-Ansicht" }).click();
  assert.equal(await page.locator(orbitFrame).evaluate((iframe) => iframe.offsetWidth), 390);
  await page.getByRole("button", { name: "Volle Breite" }).click();
  const frame = page.frameLocator(orbitFrame);
  await frame.getByRole("link", { name: "Selected work", exact: true }).click();
  await frame.getByRole("heading", { name: /Selected\s*work/i }).waitFor();
  await page.getByRole("button", { name: "Prompt kopieren", exact: true }).click();
  await page.getByText("Prompt kopiert.", { exact: true }).waitFor();
  const directUrl = await page.getByRole("link", { name: "Website öffnen" }).getAttribute("href");
  assert.equal(new URL(directUrl, url).href, new URL("demo/sites/orbit/", url).href);
  await page.getByRole("button", { name: "Galerielink kopieren" }).click();
  await page.getByText("Galerielink kopiert.").waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), new URL("galerie/orbit/", url).href);

  const back = page.getByRole("link", { name: "Zur Galerie" });
  await back.click();
  await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Live-Vorschau von Orbit Studio öffnen");
  await page.getByRole("link", { name: "Live-Vorschau von Signal Works öffnen" }).click();
  const signal = page.frameLocator('iframe[title="Interaktive Vorschau von Signal Works"]');
  const flip = signal.getByRole("button", { name: "Reverse the colours", exact: true });
  await flip.click();
  assert.equal(await flip.getAttribute("aria-pressed"), "true");

  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await back.click();
  await orbit.waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

  await page.getByRole("link", { name: "Website hinzufügen" }).click();
  await page.waitForURL(new URL("hochladen/", url).href);
  await page.getByRole("link", { name: "Vollversion lokal starten" }).waitFor();
  await page.getByRole("link", { name: "Portfolio-Galerie" }).click();
  await page.getByRole("heading", { name: "Portfolio Internet Gallery" }).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

  console.log("Demo verified: landing wall, hover, bookmarks, grid density, keyboard search, filters, detail links, frame widths, navigation, clipboard, submission entry point and mobile layout.");
} finally {
  await browser.close();
}
