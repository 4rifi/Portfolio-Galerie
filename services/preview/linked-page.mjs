import { lookup } from "node:dns/promises";
import { get as httpGet } from "node:http";
import { get as httpsGet } from "node:https";
import { isIP } from "node:net";
import ipaddr from "ipaddr.js";

const localName = /\.(?:localhost|local|internal|lan|home|arpa|onion)$/i;
const allowedResources = new Set(["stylesheet", "image", "script", "font", "xhr", "fetch"]);
const maxResponseSize = 5 * 1024 * 1024;

export function checkAddress(url) {
  if (!["https:", "http:"].includes(url.protocol) || url.port || url.username || url.password
      || !url.hostname.includes(".") || isIP(url.hostname) || url.hostname.endsWith(".")
      || localName.test(url.hostname) || url.href.length > 4096) {
    throw new Error("Unsupported website address.");
  }
}

export function publicAddress(addresses) {
  if (!addresses.length || addresses.some(({ address }) => ipaddr.parse(address).range() !== "unicast")) {
    throw new Error("A public address is required.");
  }
  return (addresses.find(({ family }) => family === 4) ?? addresses[0]).address;
}

export function allowsEmbedding(headers) {
  const policy = headers["content-security-policy"] ?? "";
  const ancestors = policy.split(/[;,]/).map((directive) => directive.trim())
    .filter((directive) => /^frame-ancestors(?:\s|$)/i.test(directive));
  if (ancestors.length) return ancestors.every((directive) => /^frame-ancestors\s+\*$/i.test(directive));
  return !/\b(?:deny|sameorigin)\b/i.test(headers["x-frame-options"] ?? "");
}

async function download(url, signal) {
  const addresses = await lookup(url.hostname, { all: true });
  const address = publicAddress(addresses);
  const get = url.protocol === "https:" ? httpsGet : httpGet;
  // Connect to the checked IP. Keep the original host for TLS verification and virtual hosting.
  return new Promise((resolve, reject) => {
    const request = get({
      hostname: address,
      servername: url.hostname,
      path: url.pathname + url.search,
      agent: false,
      signal,
      headers: {
        host: url.hostname,
        "user-agent": "PortfolioGalleryPreview/1.0",
        "accept-encoding": "identity",
        accept: "*/*",
      },
    }, resolve);
    request.on("error", reject);
  });
}

export function createReader(signal, get = download) {
  let remaining = 20 * 1024 * 1024;
  let requests = 80;

  async function read(url, redirects = 0) {
    checkAddress(url);
    signal.throwIfAborted();
    if (redirects > 4 || --requests < 0 || remaining < 1) throw new Error("Preview limit reached.");
    const response = await get(url, signal);
    const { headers, statusCode } = response;
    if ([301, 302, 303, 307, 308].includes(statusCode) && headers.location) {
      response.destroy();
      return read(new URL(headers.location, url), redirects + 1);
    }
    if (statusCode !== 200 || (headers["content-encoding"] && headers["content-encoding"] !== "identity")) {
      response.destroy();
      throw new Error("The site did not return a readable page.");
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of response) {
      remaining -= chunk.length;
      size += chunk.length;
      if (size > maxResponseSize || remaining < 0) throw new Error("Preview size limit reached.");
      chunks.push(chunk);
    }
    return { url, headers, body: Buffer.concat(chunks) };
  }
  return read;
}

function reply(route, resource) {
  const headers = {};
  for (const key of ["content-type", "content-security-policy", "access-control-allow-origin", "x-content-type-options"]) {
    if (resource.headers[key]) headers[key] = resource.headers[key];
  }
  return route.fulfill({ status: 200, headers, body: resource.body });
}

export async function prepareLinkedPage(context, page, website, signal) {
  const read = createReader(signal);
  const entry = await read(website);
  if (!/^(text\/html|application\/xhtml\+xml)\b/i.test(entry.headers["content-type"] ?? "")) {
    throw new Error("Expected an HTML website.");
  }

  // Chromium gets only fulfilled responses. Never let it follow an unchecked redirect.
  let firstDocument = true;
  await context.route("**/*", async (route) => {
    const request = route.request();
    try {
      if (request.method() !== "GET") return await route.abort();
      if (firstDocument && request.isNavigationRequest() && request.frame() === page.mainFrame()) {
        firstDocument = false;
        return await reply(route, entry);
      }
      if (!allowedResources.has(request.resourceType())) return await route.abort();
      const asset = await read(new URL(request.url()));
      await reply(route, asset);
    } catch {
      await route.abort().catch(() => {});
    }
  });
  return { url: entry.url, embeddable: allowsEmbedding(entry.headers) };
}
