import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { registerService } from "../register.mjs";
import { servicePorts } from "../ports.mjs";

const ports = servicePorts();
const port = ports.monitoring;
const dashboard = await readFile(new URL("./dashboard.html", import.meta.url));
const services = [
  { label: "Gateway", port: ports.gateway },
  { label: "Frontend", port: ports.frontend },
  { label: "Portfolio-Service", port: ports.portfolio },
  { label: "Website-Service", port: ports.website },
  { label: "Preview-Service", port: ports.preview },
  { label: "Monitoring", port },
  { label: "Eureka", port: ports.discovery },
];

async function check(service) {
  const time = performance.now();
  try {
    const response = await fetch("http://127.0.0.1:" + service.port + "/actuator/health", {
      signal: AbortSignal.timeout(1200),
    });
    const status = response.ok && (await response.json()).status === "UP" ? "UP" : "DOWN";
    return { ...service, status, latency: Math.round(performance.now() - time) };
  } catch {
    return { ...service, status: "DOWN", latency: null };
  }
}

function send(response, status, type, content) {
  response.writeHead(status, { "content-type": type, "cache-control": "no-store" });
  response.end(content);
}

const server = createServer(async (request, response) => {
  switch (request.url) {
    case "/":
    case "/monitor":
      return send(response, 200, "text/html; charset=utf-8", dashboard);
    case "/actuator/health":
      return send(response, 200, "application/json", JSON.stringify({ status: "UP" }));
    case "/monitor/status":
      return send(response, 200, "application/json", JSON.stringify(await Promise.all(services.map(check))));
    default:
      return send(response, 404, "text/plain; charset=utf-8", "Not found");
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log("Monitoring at http://127.0.0.1:" + port + "/monitor");
  const deregister = registerService("monitoring", port);
  function stop() {
    server.close();
    void deregister();
  }
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
});
