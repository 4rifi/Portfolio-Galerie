import { zip } from "fflate";

const maxFolderBytes = 48 * 1024 * 1024;
const maxUploadBytes = 12 * 1024 * 1024;
const maxFiles = 1024;

export interface WebsiteFolder {
  name: string;
  files: { path: string; file: File }[];
}

export function readWebsiteFolder(selection: ArrayLike<File>): WebsiteFolder {
  const files = Array.from(selection);
  const firstPath = files[0]?.webkitRelativePath ?? "";
  const separator = firstPath.indexOf("/");
  if (separator < 1) {
    throw new Error("Wähle den Ordner deiner fertigen Website aus.");
  }

  const name = firstPath.slice(0, separator);
  const prefix = name + "/";
  const entries: WebsiteFolder["files"] = [];
  let totalBytes = 0;

  for (const file of files) {
    if (!file.webkitRelativePath.startsWith(prefix)) {
      throw new Error("Wähle einen einzelnen Website-Ordner aus.");
    }
    const path = file.webkitRelativePath.slice(prefix.length);
    if (path.split("/").some((part) => part.startsWith(".")) || path.startsWith("__MACOSX/")) {
      continue;
    }
    entries.push({ path, file });
    totalBytes += file.size;
  }

  if (!entries.some(({ path }) => path === "index.html")) {
    throw new Error("Wähle den Exportordner, in dem die index.html direkt liegt.");
  }
  if (entries.length > maxFiles || totalBytes > maxFolderBytes) {
    throw new Error("Der Website-Ordner darf bis zu 1024 Dateien und insgesamt 48 MiB enthalten.");
  }

  return { name, files: entries };
}

export async function prepareWebsiteUpload(folder: WebsiteFolder): Promise<Blob> {
  const files = await Promise.all(folder.files.map(async ({ path, file }) =>
    [path, new Uint8Array(await file.arrayBuffer())] as const,
  )).catch(() => {
    throw new Error("Die Dateien konnten nicht gelesen werden. Wähle den Website-Ordner erneut aus.");
  });

  const archive = await new Promise<Uint8Array>((resolve, reject) => {
    zip(Object.fromEntries(files), { level: 3 }, (error, bytes) => {
      if (error) reject(error);
      else resolve(bytes);
    });
  });

  if (archive.byteLength > maxUploadBytes) {
    throw new Error("Die Website überschreitet das Upload-Limit von 12 MiB nach Komprimierung.");
  }
  return new Blob([new Uint8Array(archive)], { type: "application/zip" });
}
