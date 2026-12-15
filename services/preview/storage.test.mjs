import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, utimes } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { localStorage, privateStorage } from "./storage.mjs";

const id = "2374c45e-d359-40e0-ab76-1c1c7fb6a5e8";
const sample = {
  bytes: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 240, 159, 154, 128]),
  info: { title: "Studio\nGrün", linked: true, embeddable: false },
};

test("local previews expire for links and remain available for folders until removal", async () => {
  const root = await mkdtemp(join(tmpdir(), "gallery-preview-"));
  try {
    const store = await localStorage(root);
    assert.equal(await store.read(id), null);
    await store.write(id, sample);
    assert.deepEqual(await store.read(id), sample);
    const image = join(root, "previews", id + ".png");
    await utimes(image, new Date(0), new Date(0));
    assert.equal(await store.read(id), null);
    const folder = { ...sample, info: { ...sample.info, linked: false } };
    await store.write(id, folder);
    await utimes(image, new Date(0), new Date(0));
    assert.deepEqual(await store.read(id), folder);
    await store.remove(id);
    await store.remove(id);
    assert.equal(await store.read(id), null);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("the private Blob adapter stores one complete preview, expires it and removes it", async () => {
  const objects = new Map();
  let uploadedAt = new Date();
  const store = privateStorage({
    put: async (key, bytes, options) => {
      assert.equal(options.access, "private");
      assert.equal(options.addRandomSuffix, false);
      assert.equal(options.allowOverwrite, true);
      objects.set(key, bytes);
    },
    get: async (key, options) => {
      assert.equal(options.access, "private");
      assert.equal(options.useCache, false);
      if (!objects.has(key)) return null;
      return { blob: { uploadedAt }, stream: new Response(objects.get(key)).body };
    },
    del: async (key) => objects.delete(key),
  });
  assert.equal(await store.read(id), null);
  await store.write(id, sample);
  assert.deepEqual(await store.read(id), sample);
  assert.equal(objects.size, 1);
  uploadedAt = new Date(0);
  assert.equal(await store.read(id), null);
  await store.remove(id);
  assert.equal(objects.size, 0);
});

test("a Blob outage cannot trigger a public or local fallback", async () => {
  const store = privateStorage({ get: async () => { throw new Error("Unavailable"); } });
  await assert.rejects(store.read(id), /Unavailable/);
});
