import { createServer } from "node:http";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { registerService } from "../register.mjs";

const port = 3214;
const origin = new URL(process.env.GALLERY_WEBSITE_ORIGIN ?? "http://127.0.0.1:3213");
const dataRoot = process.env.GALLERY_DATA_DIR ?? resolve(import.meta.dirname, "../../.data");
const cache = resolve(dataRoot, "previews");
await mkdir(cache, { recursive: true });
const pending = new Map();
let queue = Promise.resolve();

class PreviewError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function ensureWebsite(id) {
  const response = await fetch("http://127.0.0.1:3210/api/sites/" + id, {
    signal: AbortSignal.timeout(4000),
  });
  if (response.status === 404) throw new PreviewError(404, "Website not found.");
  if (!response.ok) throw new PreviewError(503, "Website service unavailable.");
}

async function capture(id, destination) {
  await ensureWebsite(id);
  const website = new URL("/sites/" + id + "/", origin);
  const browser = await chromium.launch({ chromiumSandbox: true, timeout: 8000 });
  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      serviceWorkers: "block",
      acceptDownloads: false,
    });
    await context.route("**/*", (route) => {
      const target = new URL(route.request().url());
      const allowed = target.origin === website.origin && target.pathname.startsWith(website.pathname)
        && route.request().method() === "GET";
      return allowed ? route.continue() : route.abort();
    });
    await context.routeWebSocket("**/*", (socket) => socket.close());

    const page = await context.newPage();
    const response = await page.goto(website.href, { waitUntil: "load", timeout: 8000 });
    if (!response?.ok()) throw new PreviewError(502, "The website could not be rendered.");
    const bytes = await page.screenshot({ animations: "disabled", timeout: 6000 });
    const temporary = destination + ".tmp";
    try {
      await writeFile(temporary, bytes);
      await rename(temporary, destination);
    } finally {
      await rm(temporary, { force: true });
    }
    return bytes;
  } finally {
    await browser.close();
  }
}

async function image(id) {
  const destination = resolve(cache, id + ".png");
  try {
    return await readFile(destination);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  const existing = pending.get(id);
  if (existing) return existing;
  if (pending.size >= 6) throw new PreviewError(503, "The preview service is busy.");

  const job = queue.then(() => capture(id, destination)).finally(() => pending.delete(id));
  queue = job.catch(() => {});
  pending.set(id, job);
  return job;
}

function json(response, status, body) {
  response.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  response.end(JSON.stringify(body));
}

const server = createServer(async (request, response) => {
  if (request.method === "GET" && request.url === "/actuator/health") {
    return json(response, 200, { status: "UP" });
  }

  const match = request.url?.match(/^\/api\/previews\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.png$/);
  if (request.method !== "GET" || !match) {
    return json(response, 404, { detail: "Preview not found." });
  }

  try {
    const bytes = await image(match[1]);
    response.writeHead(200, {
      "content-type": "image/png",
      "content-length": bytes.length,
      "cache-control": "public, max-age=86400",
      "x-content-type-options": "nosniff",
    });
    response.end(bytes);
  } catch (error) {
    if (!(error instanceof PreviewError)) console.error("Preview rendering failed:", error.message);
    json(response, error instanceof PreviewError ? error.status : 502, {
      detail: error instanceof PreviewError ? error.message : "The preview could not be rendered.",
    });
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log("Preview service at http://127.0.0.1:" + port);
  const deregister = registerService("preview", port);
  function stop() {
    server.close();
    void deregister();
  }
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
});
