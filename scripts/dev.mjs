import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { registerService } from "../services/register.mjs";
import { localOrigin, servicePorts } from "../services/ports.mjs";

const project = resolve(import.meta.dirname, "..");
const frontend = resolve(project, "frontend");
const next = resolve(project, "node_modules/next/dist/bin/next");
const production = process.argv.includes("--production");
const review = process.argv.includes("--review");
const demo = process.argv.includes("--demo-auth");
const portOverride = process.argv.find((arg) => arg.startsWith("--port="))?.slice(7);
const ports = servicePorts(portOverride ?? (review ? 3220 : undefined));
const reviewData = review ? await mkdtemp(resolve(tmpdir(), "gallery-review-")) : null;
const environment = {
  ...process.env,
  GALLERY_DATA_DIR: reviewData ?? (demo ? resolve(project, ".data-demo") : process.env.GALLERY_DATA_DIR ?? resolve(project, ".data")),
  GALLERY_SERVICE_KEY: process.env.GALLERY_SERVICE_KEY ?? randomBytes(32).toString("hex"),
  GALLERY_AUTH_MODE: review || demo ? "demo" : process.env.GALLERY_AUTH_MODE ?? "github",
  PORTFOLIO_URL: localOrigin(ports.portfolio),
  PREVIEW_URL: localOrigin(ports.preview),
  WEBSITE_URL: localOrigin(ports.website),
  GALLERY_PORT: String(ports.gateway),
  GALLERY_WEBSITE_ORIGIN: review ? localOrigin(ports.website) : process.env.GALLERY_WEBSITE_ORIGIN ?? localOrigin(ports.website),
  GALLERY_REVIEW: review ? "1" : "0",
  GALLERY_DEMO: "0",
  NEXT_TELEMETRY_DISABLED: "1",
};
if (environment.GALLERY_AUTH_MODE === "demo") {
  // A local role switcher must never point at a real account database.
  for (const variable of ["GALLERY_JDBC_URL", "GALLERY_DB_USER", "GALLERY_DB_PASSWORD", "GITHUB_CLIENT_SECRET", "GITHUB_CLIENT_ID"]) {
    delete environment[variable];
  }
  environment.GALLERY_PUBLIC_ORIGIN = localOrigin(ports.gateway);
  environment.GALLERY_WEBSITE_ORIGIN = localOrigin(ports.website);
  environment.GALLERY_FOLDERS_ENABLED = "true";
}
const seed = review || (demo && !existsSync(resolve(environment.GALLERY_DATA_DIR, "gallery.mv.db")));
const children = new Set();
let stopping = false;
let discovery;
let deregisterFrontend = () => Promise.resolve();

function launch(command, args, cwd = project) {
  const batch = process.platform === "win32" && /\.(cmd|bat)$/i.test(command);
  const child = spawn(batch ? '"' + command + '"' : command, args, {
    cwd, env: environment, stdio: "inherit", shell: batch,
  });
  children.add(child);
  child.once("exit", () => children.delete(child));
  child.once("error", (error) => console.error(error.message));
  return child;
}

function exitCode(child) {
  return new Promise((complete) => {
    child.once("exit", (code) => complete(code ?? 1));
    child.once("error", () => complete(1));
  });
}

async function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  await deregisterFrontend();
  // Keep Eureka available while the other services deregister.
  await Promise.all([...children].filter((child) => child !== discovery).map((child) => {
    const stopped = exitCode(child);
    child.kill("SIGTERM");
    return stopped;
  }));
  discovery?.kill("SIGTERM");
  if (reviewData) await rm(reviewData, { recursive: true, force: true });
}

function service(name, command, args, { cwd = project, required = true } = {}) {
  const child = launch(command, args, cwd);
  void exitCode(child).then((code) => {
    if (!stopping) {
      console.error(name + " stopped unexpectedly.");
      if (required) void stop(code || 1);
    }
  });
  return child;
}

async function waitForHealth(port, path = "/actuator/health", method = "GET") {
  for (let attempt = 0; attempt < 60 && !stopping; attempt++) {
    const result = await fetch("http://127.0.0.1:" + port + path, {
      method,
      signal: AbortSignal.timeout(1000),
    }).catch(() => null);
    if (result?.ok) return;
    await delay(1000);
  }
  throw new Error("The service on port " + port + " did not respond at " + path + ".");
}

async function javaService(name, mainClass) {
  const target = resolve(project, "services", name, "target");
  const dependencies = await readFile(resolve(target, "runtime-classpath"), "utf8");
  const classpath = [resolve(target, "classes"), dependencies.trim()].join(delimiter);
  return service(name, "java", [
    "-cp", classpath, "ch.portfoliogalerie." + name + "." + mainClass,
    "--server.port=" + ports[name],
    "--eureka.client.service-url.defaultZone=" + localOrigin(ports.discovery) + "/eureka/",
    "--gallery.gateway-url=" + localOrigin(ports.gateway),
  ]);
}

process.once("SIGINT", () => void stop(0));
process.once("SIGTERM", () => void stop(0));

try {
  await Promise.all(Object.values(ports).map(async (port) => {
    const active = await fetch(localOrigin(port) + "/actuator/health", { signal: AbortSignal.timeout(1200) }).catch(() => null);
    if (active) throw new Error("Port " + port + " is already in use. Choose a different gateway with --port=3230.");
  }));
  if (production) {
    const build = launch(process.execPath, [next, "build"], frontend);
    if (await exitCode(build)) throw new Error("Next.js could not build the frontend.");
  }

  const maven = process.env.MAVEN_BIN ?? (process.platform === "win32" ? "mvn.cmd" : "mvn");
  const build = launch(maven, [
    "-q", "compile", "dependency:build-classpath", "-Dmdep.outputFile=target/runtime-classpath", "-DincludeScope=runtime",
  ]);
  if (await exitCode(build)) throw new Error("Maven could not build the services.");

  discovery = await javaService("discovery", "DiscoveryApplication");
  await waitForHealth(ports.discovery);
  await javaService("gateway", "GatewayApplication");
  await javaService("portfolio", "PortfolioApplication");
  await javaService("website", "WebsiteApplication");
  service("monitoring", process.execPath, ["services/monitoring/server.mjs"]);
  if (!process.argv.includes("--without-preview")) {
    service("preview", process.execPath, ["services/preview/server.mjs"], { required: false });
  }

  service("frontend", process.execPath, [
    next, production ? "start" : "dev", "--hostname", "127.0.0.1", "--port", String(ports.frontend),
  ], { cwd: frontend });
  await waitForHealth(ports.frontend);
  deregisterFrontend = registerService("frontend", ports.frontend, ports.discovery);
  await waitForHealth(ports.gateway, "/api/portfolios");
  await waitForHealth(ports.gateway, "/api/sites", "OPTIONS");
  await waitForHealth(ports.gateway, "/");
  console.log("Gallery: " + localOrigin(ports.gateway) + "/");
  console.log("Monitoring: " + localOrigin(ports.monitoring) + "/monitor");
  if (seed) {
    if (await exitCode(launch(process.execPath, ["scripts/seed.mjs"]))) throw new Error("Could not load examples.");
  }
  if (review) {
    const { captureReview } = await import("./review-gallery.mjs");
    await captureReview(localOrigin(ports.gateway), process.argv.find((arg) => arg.startsWith("--check-url="))?.slice(12));
    await stop(0);
  }
} catch (error) {
  if (!stopping) {
    console.error(error.stack ?? error.message);
    await stop(1);
  }
}
