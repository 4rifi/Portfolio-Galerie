import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const day = 24 * 60 * 60 * 1000;

async function save(destination, bytes) {
  const temporary = destination + ".tmp";
  try {
    await writeFile(temporary, bytes);
    await rename(temporary, destination);
  } finally {
    await rm(temporary, { force: true });
  }
}

export async function localStorage(root) {
  const cache = resolve(root, "previews");
  await mkdir(cache, { recursive: true });
  const path = (id) => resolve(cache, id + ".png");
  return {
    async read(id) {
      const image = path(id);
      try {
        const file = await stat(image);
        const metadata = await readFile(image + ".json", "utf8").catch((error) => {
          if (error.code !== "ENOENT") throw error;
          return null;
        });
        // Pre-link caches contain screenshots of local folders only.
        const info = metadata ? JSON.parse(metadata) : { title: "", embeddable: true, linked: false };
        if (info.linked && Date.now() - file.mtimeMs >= day) return null;
        return { bytes: await readFile(image), info };
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
        return null;
      }
    },
    async write(id, { bytes, info }) {
      await save(path(id) + ".json", JSON.stringify(info));
      await save(path(id), bytes);
    },
    async remove(id) {
      await Promise.all(["", ".json"].map((suffix) => rm(path(id) + suffix, { force: true })));
    },
  };
}

export function privateStorage(blobs) {
  // Store one object per site. The short JSON line and the PNG always move together.
  const path = (id) => "gallery/previews/v1/" + id + ".bin";
  return {
    async read(id) {
      const result = await blobs.get(path(id), {
        access: "private", useCache: false, abortSignal: AbortSignal.timeout(10_000),
      });
      if (!result) return null;
      if (Date.now() - result.blob.uploadedAt.getTime() >= day) {
        await result.stream.cancel();
        return null;
      }
      const data = Buffer.from(await new Response(result.stream).arrayBuffer());
      const newline = data.indexOf(10);
      if (newline < 0 || newline > 2048) throw new Error("Invalid preview metadata.");
      return { info: JSON.parse(data.subarray(0, newline).toString()), bytes: data.subarray(newline + 1) };
    },
    async write(id, { bytes, info }) {
      await blobs.put(path(id), Buffer.concat([Buffer.from(JSON.stringify(info) + "\n"), bytes]), {
        access: "private", contentType: "application/octet-stream", allowOverwrite: true,
        addRandomSuffix: false, abortSignal: AbortSignal.timeout(12_000),
      });
    },
    async remove(id) {
      await blobs.del(path(id), { abortSignal: AbortSignal.timeout(12_000) });
    },
  };
}
