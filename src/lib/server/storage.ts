import "server-only";
import { createHash } from "node:crypto";
import {
  access,
  mkdir,
  readFile,
  rm,
  statfs,
  writeFile,
} from "node:fs/promises";
import { dirname, isAbsolute, join, resolve } from "node:path";
// Files live outside the web root and are only served after an access check.
// Production must name a permanent folder, because each release replaces the project folder.
function storageRoot() {
  const folder = process.env.CRM_STORAGE_DIR;
  if (folder) {
    if (!isAbsolute(folder)) throw Error("CRM_STORAGE_DIR must be absolute");
    return resolve(folder);
  }
  if (process.env.CRM_ENV === "production")
    throw Error("CRM_STORAGE_DIR is required in production");
  return join(/* turbopackIgnore: true */ process.cwd(), "private-storage");
}
// For the System page. Local work creates the folder with the first photo.
export async function storageSpace() {
  try {
    const folder = storageRoot();
    const ready = await access(folder).then(
      () => true,
      () => false,
    );
    const disk = await statfs(ready ? folder : dirname(folder));
    return {
      ready,
      free: disk.bavail * disk.bsize,
      total: disk.blocks * disk.bsize,
    };
  } catch {
    return null;
  }
}
// The database applies the same pattern. Nothing a person types reaches a path.
const pattern = /^cases\/\d{4}\/[A-Za-z0-9-]{1,64}\/\d{3}-[a-z]+\.jpg$/;
function place(file: string) {
  if (!pattern.test(file)) throw Error("Unexpected file path");
  return join(storageRoot(), ...file.split("/"));
}
export const fingerprint = (bytes: Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");
export async function store(file: string, bytes: Uint8Array) {
  const path = place(file);
  await mkdir(dirname(path), { recursive: true });
  // Never overwrite an earlier photo.
  await writeFile(path, bytes, { flag: "wx" });
}
export const discard = (file: string) => rm(place(file), { force: true });
export async function load(file: string, sha256: string) {
  const bytes = await readFile(place(file));
  if (fingerprint(bytes) !== sha256) throw Error("Stored file was changed");
  return new Uint8Array(bytes);
}
