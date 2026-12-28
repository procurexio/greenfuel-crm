import { drainLater } from "@/features/tracking/service";
import { readBody } from "@/lib/server/body";
import { allowance, register } from "@/features/dealer-intake/service";
import { registrationUrl } from "@/features/dealer-intake/credential";
const headers = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};
async function body(request: Request) {
  return JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(
      await readBody(request, 32768),
    ),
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
    const result = await register(await body(request));
    drainLater();
    return Response.json(result, { headers });
  } catch {
    console.warn("Dealer submission rejected");
    return new Response(null, { status: 400, headers });
  }
}
