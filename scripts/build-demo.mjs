import { spawnSync } from "node:child_process";
import { cp, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import examples from "../examples/catalog.json" with { type: "json" };

const root = resolve(import.meta.dirname, "..");
const output = resolve(root, "frontend/out");
const build = spawnSync("npm", ["run", "build", "--workspace", "frontend"], {
  cwd: root,
  env: { ...process.env, GALLERY_DEMO: "1", NEXT_TELEMETRY_DISABLED: "1" },
  stdio: "inherit",
});
if (build.status !== 0) throw build.error ?? new Error("Demo frontend build failed.");

const sites = resolve(output, "demo/sites");
const previews = resolve(output, "demo/previews");
await mkdir(sites, { recursive: true });
await mkdir(previews, { recursive: true });

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  for (const { folder } of examples) {
    const source = resolve(root, "examples", folder);
    await cp(source, resolve(sites, folder), { recursive: true });
    await page.goto(pathToFileURL(resolve(source, "index.html")).href, { waitUntil: "load" });
    await page.screenshot({ path: resolve(previews, folder + ".png"), animations: "disabled" });
    console.log("Rendered " + folder);
  }
} finally {
  await browser.close();
}
