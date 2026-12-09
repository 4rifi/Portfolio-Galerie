import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { delimiter, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { registerService } from "../services/register.mjs";

const project = resolve(import.meta.dirname, "..");
const frontend = resolve(project, "frontend");
const next = resolve(project, "node_modules/next/dist/bin/next");
const production = process.argv.includes("--production");
const environment = {
  ...process.env,
  GALLERY_DATA_DIR: process.env.GALLERY_DATA_DIR ?? resolve(project, ".data"),
  GALLERY_DEMO: "0",
  NEXT_TELEMETRY_DISABLED: "1",
};
const children = new Set();
let stopping = false;
let deregisterFrontend = () => Promise.resolve();

function launch(command, args, cwd = project) {
  const child = spawn(command, args, { cwd, env: environment, stdio: "inherit" });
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
  for (const child of children) child.kill("SIGTERM");
}

function service(name, command, args, { cwd = project, required = true } = {}) {
  const child = launch(command, args, cwd);
  void exitCode(child).then((code) => {
    if (!stopping) {
      console.error(name + " stopped unexpectedly.");
      if (required) void stop(code || 1);
    }
  });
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
  service(name, "java", ["-cp", classpath, "ch.portfoliogalerie." + name + "." + mainClass]);
}

process.once("SIGINT", () => void stop(0));
process.once("SIGTERM", () => void stop(0));

try {
  if (production) {
    const build = launch(process.execPath, [next, "build"], frontend);
    if (await exitCode(build)) throw new Error("Next.js could not build the frontend.");
  }

  const build = launch(process.env.MAVEN_BIN ?? "mvn", [
    "-q", "compile", "dependency:build-classpath", "-Dmdep.outputFile=target/runtime-classpath", "-DincludeScope=runtime",
  ]);
  if (await exitCode(build)) throw new Error("Maven could not build the services.");

  await javaService("discovery", "DiscoveryApplication");
  await waitForHealth(3216);
  await javaService("gateway", "GatewayApplication");
  await javaService("portfolio", "PortfolioApplication");
  await javaService("website", "WebsiteApplication");
  service("monitoring", process.execPath, ["services/monitoring/server.mjs"]);
  if (!process.argv.includes("--without-preview")) {
    service("preview", process.execPath, ["services/preview/server.mjs"], { required: false });
  }

  service("frontend", process.execPath, [
    next, production ? "start" : "dev", "--hostname", "127.0.0.1", "--port", "3211",
  ], { cwd: frontend });
  await waitForHealth(3211);
  deregisterFrontend = registerService("frontend", 3211);
  await waitForHealth(3210, "/api/portfolios");
  await waitForHealth(3210, "/api/sites", "OPTIONS");
  await waitForHealth(3210, "/");
  console.log("Gallery: http://localhost:3210/");
  console.log("Monitoring: http://localhost:3215/monitor");
} catch (error) {
  if (!stopping) {
    console.error(error.message);
    await stop(1);
  }
}
