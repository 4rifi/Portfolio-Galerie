import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { test } from "node:test";
import { allowsEmbedding, checkAddress, createReader, publicAddress } from "./linked-page.mjs";

test("allows ordinary sites and requires every DNS answer to be public", () => {
  checkAddress(new URL("https://portfolio.example.org/studio?view=all#work"));
  const publicRecord = { address: "93.184.216.34", family: 4 };
  assert.equal(publicAddress([publicRecord]), publicRecord.address);
  for (const address of ["127.0.0.1", "192.168.1.1", "10.0.0.1", "169.254.1.2", "::1", "::ffff:127.0.0.1", "fc00::1", "2001:db8::1"]) {
    assert.throws(() => publicAddress([publicRecord, { address }]));
  }
  for (const value of ["data:,hello", "file:///test", "https://a:b@example.org", "http://localhost",
    "http://127.0.0.1", "http://[::1]", "http://router.local", "https://example.org:1234"]) {
    assert.throws(() => checkAddress(new URL(value)));
  }
});

test("checks each redirect before the next network request and stops redirect loops", async () => {
  let calls = 0;
  const redirect = (location) => ({ statusCode: 302, headers: { location }, destroy() {} });
  const read = createReader(new AbortController().signal, async () => {
    calls++;
    return redirect("http://localhost/");
  });
  await assert.rejects(read(new URL("https://example.org")), /Unsupported/);
  assert.equal(calls, 1);
  const loop = createReader(new AbortController().signal, async () => redirect("/again"));
  await assert.rejects(loop(new URL("https://example.org")), /limit/);
});

test("bounds a streamed response even without a Content-Length header", async () => {
  const read = createReader(new AbortController().signal, async () =>
    Object.assign(Readable.from([Buffer.alloc(3_000_000), Buffer.alloc(3_000_000)]), { statusCode: 200, headers: {} }));
  await assert.rejects(read(new URL("https://example.org/large")), /size limit/);
});

test("shows a screenshot when the publisher limits framing", () => {
  assert.equal(allowsEmbedding({}), true);
  assert.equal(allowsEmbedding({ "x-frame-options": "SAMEORIGIN" }), false);
  assert.equal(allowsEmbedding({ "x-frame-options": "deny" }), false);
  assert.equal(allowsEmbedding({ "content-security-policy": "script-src 'self'; frame-ancestors 'none'" }), false);
  assert.equal(allowsEmbedding({ "content-security-policy": "frame-ancestors *" }), true);
});
