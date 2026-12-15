import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";

const api = "http://portfolio:8080";
const website = "http://website:8080";
const preview = "http://preview:8080";
const origin = "https://gallery.example";
const headers = { origin, "x-gallery-action": "1", "content-type": "application/json" };
const authenticated = { ...headers, cookie: "__Host-gallery_session=isolated-test-only" };
const post = (url, data, custom = headers) => fetch(url, { method: "POST", headers: custom, body: JSON.stringify(data) });

for (const base of [api, website, preview]) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const result = await fetch(base + "/actuator/health", { signal: AbortSignal.timeout(3000) }).catch(() => null);
    if (result?.ok) break;
    if (attempt === 59) throw new Error("Service did not start: " + base);
    await delay(1000);
  }
}

const session = await fetch(api + "/api/auth/session");
assert.ok(session.ok);
assert.match(session.headers.get("cache-control"), /no-store/);
assert.deepEqual(await session.json(), { mode: "github", user: null, foldersEnabled: false });
assert.equal((await post(api + "/api/auth/demo", { account: "owner" })).status, 404);
assert.equal((await post(website + "/api/sites", { url: "https://example.org/" })).status, 404);
assert.equal((await fetch(api + "/api/manage")).status, 401);
assert.equal((await fetch(api + "/api/cron/cleanup")).status, 404);
const start = await fetch(api + "/api/auth/github?next=https%3A%2F%2Fexample.net", { redirect: "manual" });
assert.equal(start.status, 302);
const redirect = new URL(start.headers.get("location"));
assert.equal(redirect.origin, "https://github.com");
assert.equal(redirect.searchParams.get("redirect_uri"), origin + "/api/auth/github/callback");
assert.equal(redirect.searchParams.get("code_challenge_method"), "S256");
const oauthCookie = start.headers.get("set-cookie");
for (const part of ["__Host-gallery_oauth=", "Path=/", "Secure", "HttpOnly", "SameSite=Lax", ".galerie"]) {
  assert.ok(oauthCookie.includes(part), "Missing OAuth cookie attribute " + part);
}
const denied = await fetch(api + "/api/auth/github/callback?code=invalid&state=no", {
  headers: { cookie: oauthCookie.split(";")[0] }, redirect: "manual",
});
assert.equal(denied.status, 303);
assert.equal(new URL(denied.headers.get("location"), api).searchParams.get("login"), "failed");
assert.equal((await fetch(preview + "/api/previews/00000000-0000-4000-8000-111111111111.png")).status, 404);

const entry = { url: "https://example.org/gallery" };
assert.equal((await post(api + "/api/sites", entry)).status, 401);
assert.equal((await fetch(api + "/api/sites", { method: "POST",
  headers: { ...authenticated, "content-type": "application/zip" }, body: "invalid" })).status, 415);
const registration = await post(api + "/api/sites", entry, authenticated);
assert.equal(registration.status, 201);
const site = await registration.json();
assert.equal(site.siteUrl, entry.url);
assert.equal((await fetch(api + "/api/sites/" + site.siteId)).status, 404);
const created = await post(api + "/api/portfolios", { siteId: site.siteId, title: "Cloud check" }, authenticated);
assert.equal(created.status, 201);
const path = api + "/api/portfolios/" + (await created.json()).slug;
assert.equal((await (await fetch(path)).json()).canManage, false);
assert.equal((await (await fetch(path, { headers: authenticated })).json()).canManage, true);
assert.equal((await fetch(path, { method: "DELETE", headers: authenticated })).status, 204);
assert.equal((await fetch(path)).status, 404);
assert.equal((await fetch(preview + "/api/previews/" + site.siteId + ".png")).status, 404);
const cron = await fetch(api + "/api/cron/cleanup", {
  headers: { authorization: "Bearer local-integration-check-cron-disabled-in-production" },
});
assert.equal(cron.status, 200);
assert.equal((await cron.json()).removed, 0);
console.log("Verified the cloud images, private bindings on Docker's isolated network, OAuth redirect, PostgreSQL, URL intake, trash and cron authentication.");
