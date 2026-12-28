import "server-only";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import { Readable } from "node:stream";
// App builds lie next to the photos, outside the web root. An operator copies them there.
function folder() {
  const root = process.env.CRM_STORAGE_DIR;
  if (root && !isAbsolute(root))
    throw Error("CRM_STORAGE_DIR must be absolute");
  if (!root && process.env.NODE_ENV === "production")
    throw Error("CRM_STORAGE_DIR is required in production");
  return join(
    root ?? join(/* turbopackIgnore: true */ process.cwd(), "private-storage"),
    "releases",
  );
}
const pattern = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}[.]apk$/;
export async function buildSize(file: string) {
  if (!pattern.test(file)) return null;
  const found = await stat(join(folder(), file)).catch(() => null);
  return found?.isFile() ? found.size : null;
}
export async function openBuild(file: string) {
  const size = await buildSize(file);
  return size === null
    ? null
    : {
        size,
        body: Readable.toWeb(
          createReadStream(join(folder(), file)),
        ) as ReadableStream<Uint8Array>,
      };
}
