import { localOrigin, servicePorts } from "./ports.mjs";

export function registerService(name, port, registryPort = servicePorts().discovery) {
  const registry = localOrigin(registryPort) + "/eureka/apps";
  const app = name.toUpperCase();
  const host = "127.0.0.1";
  const serviceUrl = "http://" + host + ":" + port;
  const instanceId = host + ":" + name + ":" + port;
  const endpoint = registry + "/" + app;
  const heartbeat = endpoint + "/" + encodeURIComponent(instanceId);
  const instance = {
    instanceId,
    app,
    hostName: host,
    ipAddr: host,
    port: { "$": port, "@enabled": "true" },
    securePort: { "$": 443, "@enabled": "false" },
    vipAddress: name,
    status: "UP",
    homePageUrl: serviceUrl + "/",
    statusPageUrl: serviceUrl + "/actuator/health",
    healthCheckUrl: serviceUrl + "/actuator/health",
    leaseInfo: { renewalIntervalInSecs: 5, durationInSecs: 15 },
    dataCenterInfo: {
      "@class": "com.netflix.appinfo.InstanceInfo$DefaultDataCenterInfo",
      name: "MyOwn",
    },
  };
  let registered = false;
  let stopped = false;
  let timer;
  let pending;

  async function refresh() {
    try {
      if (registered) {
        const response = await fetch(heartbeat, {
          method: "PUT",
          signal: AbortSignal.timeout(1500),
        });
        if (response.ok) return;
        registered = false;
      }
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ instance }),
        signal: AbortSignal.timeout(1500),
      });
      registered = response.ok;
    } catch {
      registered = false;
    }
  }

  function schedule() {
    pending = refresh().finally(() => {
      if (!stopped) timer = setTimeout(schedule, 5000);
    });
  }

  schedule();
  return async function deregister() {
    stopped = true;
    clearTimeout(timer);
    await pending;
    if (registered) {
      await fetch(heartbeat, { method: "DELETE", signal: AbortSignal.timeout(1500) }).catch(() => {});
    }
  };
}
