import { createServer } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { registerService } from "../register.mjs";
import { localOrigin, servicePorts } from "../ports.mjs";
import { prepareLinkedPage } from "./linked-page.mjs";

const ports = servicePorts();
const port = ports.preview;
const portfolio = process.env.PORTFOLIO_URL ?? localOrigin(ports.portfolio);
const key = process.env.GALLERY_SERVICE_KEY ?? "";
if (key.length < 32) throw new Error("Missing or weak service key.");
const origin = new URL(process.env.GALLERY_WEBSITE_ORIGIN ?? localOrigin(ports.website));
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

async function loadSite(id, cookie) {
  const response = await fetch(new URL("/api/sites/" + id, portfolio), {
    headers: cookie ? { cookie } : {},
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (response.status === 404) throw new PreviewError(404, "Website not found.");
  if (!response.ok) throw new PreviewError(503, "Website service unavailable.");
  return response.json();
}

async function save(destination, bytes) {
  const temporary = destination + ".tmp";
  try {
    await writeFile(temporary, bytes);
    await rename(temporary, destination);
  } finally {
    await rm(temporary, { force: true });
  }
}

async function capture(site, destination) {
  const id = site.siteId;
  const browser = await chromium.launch({
    chromiumSandbox: true,
    timeout: 8000,
    // Linked websites must use the checked reader, even for requests outside Playwright routing.
    proxy: site.linked ? { server: "http://127.0.0.1:9", bypass: "<-loopback>" } : undefined,
  });
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), 14_000);
  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      serviceWorkers: "block",
      acceptDownloads: false,
    });
    await context.routeWebSocket("**/*", (socket) => socket.close());
    const page = await context.newPage();
    let website = new URL("/sites/" + id + "/", origin);
    let embeddable = true;
    if (site.linked) {
      const linked = await prepareLinkedPage(context, page, new URL(site.siteUrl), controller.signal);
      website = linked.url;
      embeddable = linked.embeddable;
    } else {
      await context.route("**/*", async (route) => {
        const target = new URL(route.request().url());
        const allowed = target.origin === website.origin && target.pathname.startsWith(website.pathname)
          && route.request().method() === "GET";
        if (!allowed) return route.abort();
        // Keep internal credentials out of the page and never follow an untrusted redirect with them.
        const response = await route.fetch({ maxRedirects: 0, headers: { "x-gallery-service": key } });
        return route.fulfill({ response });
      });
    }
    const response = await page.goto(website.href, { waitUntil: "load", timeout: 8000 });
    if (!response?.ok()) throw new PreviewError(502, "The website could not be rendered.");
    if (site.linked) {
      await page.waitForLoadState("networkidle", { timeout: 2000 }).catch(() => {});
    }
    const info = { title: (await page.title()).trim().slice(0, 80), embeddable, linked: site.linked };
    const bytes = await page.screenshot({ animations: "disabled", timeout: 6000 });
    await save(destination + ".json", JSON.stringify(info));
    await save(destination, bytes);
    return { bytes, info };
  } finally {
    clearTimeout(deadline);
    controller.abort();
    await browser.close();
  }
}

async function preview(site) {
  const id = site.siteId;
  const destination = resolve(cache, id + ".png");
  try {
    const file = await stat(destination);
    const metadata = await readFile(destination + ".json", "utf8").catch((error) => {
      if (error.code !== "ENOENT") throw error;
      // Pre-link caches contain screenshots of local folders only.
      return null;
    });
    const info = metadata ? JSON.parse(metadata) : { title: "", embeddable: true, linked: false };
    if (!info.linked || Date.now() - file.mtimeMs < 86_400_000) {
      return { bytes: await readFile(destination), info };
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  const existing = pending.get(id);
  if (existing) return existing;
  if (pending.size >= 6) throw new PreviewError(503, "The preview service is busy.");

  const job = queue.then(() => capture(site, destination)).finally(() => pending.delete(id));
  queue = job.catch(() => {});
  pending.set(id, job);
  return job;
}

function json(response, status, body) {
  response.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  response.end(JSON.stringify(body));
}

const server = createServer(async (request, response) => {
  const removal = request.url?.match(/^\/internal\/previews\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/);
  if (request.method === "DELETE" && removal) {
    const supplied = Buffer.from(request.headers["x-gallery-service"] ?? "");
    if (supplied.length !== Buffer.byteLength(key) || !timingSafeEqual(supplied, Buffer.from(key))) {
      return json(response, 404, { detail: "Not found." });
    }
    const id = removal[1];
    try {
      await pending.get(id)?.catch(() => {});
      await Promise.all([".png", ".png.json"].map((suffix) => rm(resolve(cache, id + suffix), { force: true })));
      response.writeHead(204);
      return response.end();
    } catch {
      return json(response, 503, { detail: "Cleanup unavailable." });
    }
  }
  if (request.method === "GET" && request.url === "/actuator/health") {
    return json(response, 200, { status: "UP" });
  }

  const match = request.url?.match(/^\/api\/previews\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.(png|json)$/);
  if (request.method !== "GET" || !match) {
    return json(response, 404, { detail: "Preview not found." });
  }

  try {
    const site = await loadSite(match[1], request.headers.cookie);
    const { bytes, info } = await preview(site);
    if (match[2] === "json") return json(response, 200, info);
    response.writeHead(200, {
      "content-type": "image/png",
      "content-length": bytes.length,
      "cache-control": "private, no-store",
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
