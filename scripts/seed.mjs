import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

const gateway = "http://127.0.0.1:3210";
const examples = [
  {
    folder: "orbit",
    title: "Orbit Studio",
    description: "Ein spielerisches Studio-Portfolio mit grosser Typografie und einer Projekt-Unterseite.",
    tags: ["Beispiel", "Interaktiv", "Webdesign"],
    prompt: "Entwirf ein Portfolio mit einer dunklen Bühne, grossen Headlines und einem hellen Akzent. Gib der Projektansicht viel Freiraum.",
  },
  {
    folder: "form",
    title: "Form und Fläche",
    description: "Ein reduziertes Portfolio für Formstudien und Editorial Design.",
    tags: ["Beispiel", "Minimalistisch", "Editorial"],
    prompt: "",
  },
  {
    folder: "signal",
    title: "Signal Works",
    description: "Ein farbiges Experiment mit digitaler Typografie und einer interaktiven Farbfläche.",
    tags: ["Beispiel", "Interaktiv", "Typografie"],
    prompt: "",
  },
];

async function request(path, options) {
  const response = await fetch(gateway + path, { ...options, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) {
    throw new Error(path + " returned " + response.status + ". Start the gallery before seeding.");
  }
  return response.json();
}

const workspace = await mkdtemp(resolve(tmpdir(), "portfolio-gallery-"));
try {
  const existing = await request("/api/portfolios");
  for (const { folder, ...metadata } of examples) {
    if (existing.some((entry) => entry.title === metadata.title && entry.tags.includes("Beispiel"))) continue;
    const source = resolve(import.meta.dirname, "../examples", folder);
    const archive = resolve(workspace, folder + ".zip");
    const result = spawnSync("jar", ["--create", "--file", archive, "--no-manifest", "-C", source, "."], { stdio: "inherit" });
    if (result.status !== 0) throw new Error("Could not create the example ZIP for " + folder);

    const { siteId } = await request("/api/sites", {
      method: "POST",
      headers: { "content-type": "application/zip" },
      body: await readFile(archive),
    });
    await request("/api/portfolios", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...metadata, siteId }),
    });
    console.log("Published " + metadata.title);
  }
} finally {
  await rm(workspace, { recursive: true, force: true });
}
