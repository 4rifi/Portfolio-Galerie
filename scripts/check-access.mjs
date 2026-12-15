import assert from "node:assert/strict";
import { localOrigin, servicePorts } from "../services/ports.mjs";

export async function checkAccess(origin, entry) {
  const ports = servicePorts(new URL(origin).port);
  const { slug, siteId, siteUrl } = entry;
  const path = "/api/portfolios/" + slug;
  const png = "/api/previews/" + siteId + ".png";
  const metadata = "/api/previews/" + siteId + ".json";
  async function call(endpoint, method = "GET", cookie, data, expected = 200, from = origin) {
    const result = await fetch(new URL(endpoint, origin), {
      method, headers: { ...(cookie && { cookie }), "content-type": "application/json", origin: from, "x-gallery-action": "1" },
      body: data && JSON.stringify(data), signal: AbortSignal.timeout(20_000),
    });
    if (result.status !== expected) {
      const text = (await result.clone().text()).slice(0, 180);
      console.error("Unexpected response", endpoint, { authenticatedRequest: !!cookie, text });
    }
    assert.equal(result.status, expected, method + " " + endpoint + " returned " + result.status + " instead of " + expected);
    return result;
  }
  const signIn = async (account) => {
    const login = await call("/api/auth/demo", "POST", null, { account }, 204);
    assert.match(login.headers.get("set-cookie"), /HttpOnly/i);
    return login.headers.get("set-cookie").split(";")[0];
  };
  const owned = async (cookie) => (await (await call("/api/manage", "GET", cookie)).json()).entries;
  const invisible = async () => {
    for (const link of [path, "/api/sites/" + siteId, siteUrl, png, metadata]) {
      await call(link, "GET", null, null, 404);
    }
    assert.ok(!(await (await call("/api/portfolios")).json()).some((item) => item.siteId === siteId));
  };
  await call("/api/manage", "GET", null, null, 401);
  await call("/api/sites", "POST", null, { url: "https://example.org" }, 401);
  await call(localOrigin(ports.website) + "/api/sites", "POST", null, { url: "https://example.org" }, 404);
  await call(localOrigin(ports.website) + "/internal/sites/" + siteId, "DELETE", null, null, 404);
  await call(localOrigin(ports.preview) + "/internal/previews/" + siteId, "DELETE", null, null, 404);
  const owner = await signIn("owner");
  const creator = await signIn("creator");
  const visitor = await signIn("visitor");
  assert.equal((await owned(visitor)).length, 0);
  assert.ok((await owned(creator)).some((item) => item.portfolio.siteId === siteId));
  await call(path, "DELETE", visitor, null, 404);
  await call(path, "PUT", visitor, entry, 404);
  await call(path, "DELETE", creator, null, 403, "https://example.org");
  await call(path, "PATCH", creator, { action: "hide" }, 403);
  await call(path, "PATCH", owner, { action: "hide" }, 204);
  await invisible();
  await call(path, "DELETE", creator, null, 403);
  await call(path, "PATCH", owner, { action: "show" }, 204);
  await call(path, "DELETE", creator, null, 204);
  await invisible();
  await call(path, "PATCH", creator, { action: "restore" }, 204);
  await call(path);
  await call(path, "DELETE", owner, null, 204);
  await call(path, "PATCH", creator, { action: "restore" }, 403);
  await call(path, "PATCH", owner, { action: "restore" }, 204);
  await invisible();
  await call(path, "PATCH", owner, { action: "show" }, 204);
  await call("/api/manage/users/demo-owner", "PATCH", owner, { blocked: true }, 403);
  await call("/api/manage/users/demo-creator", "PATCH", visitor, { blocked: true }, 403);
  await call("/api/manage/users/demo-creator", "PATCH", owner, { blocked: true }, 204);
  await call("/api/manage", "GET", creator, null, 401);
  await call("/api/auth/demo", "POST", null, { account: "creator" }, 403);
  await invisible();
  await call("/api/manage/users/demo-creator", "PATCH", owner, { blocked: false }, 204);
  await call("/api/manage", "GET", creator, null, 401);
  await call("/api/auth/logout", "POST", owner, null, 204);
  await call("/api/manage", "GET", owner, null, 401);
  await call(siteUrl);
  await (await call(png)).arrayBuffer();
  console.log("Verified service isolation, sessions, permissions, moderation, trash, blocked accounts and cached previews.");
}
