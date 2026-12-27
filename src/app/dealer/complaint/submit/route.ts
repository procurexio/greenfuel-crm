import { allowance, register } from "@/features/dealer-intake/service";
import { registrationUrl } from "@/features/dealer-intake/credential";
const headers = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};
async function body(request: Request) {
  const max = 32768;
  if (!request.body || Number(request.headers.get("content-length")) > max)
    throw Error();
  const reader = request.body.getReader(),
    buffer = new Uint8Array(max);
  let used = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (used + value.length > max) {
      await reader.cancel();
      throw Error();
    }
    buffer.set(value, used);
    used += value.length;
  }
  return JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, used)),
  );
}
export async function POST(request: Request) {
  try {
    if (
      request.headers.get("origin") !== new URL(registrationUrl()).origin ||
      request.headers.get("content-type")?.split(";")[0] !== "application/json"
    )
      throw Error();
    if (!(await allowance("portal", 120)))
      return new Response(null, { status: 429, headers });
    return Response.json(await register(await body(request)), { headers });
  } catch {
    console.warn("Dealer submission rejected");
    return new Response(null, { status: 400, headers });
  }
}
