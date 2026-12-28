import "server-only";
// Reads a request body without ever holding more than the limit in memory.
export async function readBody(request: Request, max: number) {
  if (!request.body || Number(request.headers.get("content-length")) > max)
    throw Error("Body missing or too large");
  const reader = request.body.getReader(),
    buffer = new Uint8Array(max);
  let used = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (used + value.length > max) {
      await reader.cancel();
      throw Error("Body missing or too large");
    }
    buffer.set(value, used);
    used += value.length;
  }
  return buffer.slice(0, used);
}
// Browsers always send Origin with a POST. Refuse anything that did not start on this site.
export function sameOrigin(request: Request) {
  const origin = URL.parse(request.headers.get("origin") ?? "");
  return !!origin && origin.host === request.headers.get("host");
}
