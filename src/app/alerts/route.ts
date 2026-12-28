import { alerts, markRead } from "@/features/alerts/service";
import { drainLater } from "@/features/tracking/service";
import { readBody, sameOrigin } from "@/lib/server/body";
import { respond } from "@/lib/server/respond";
export function GET(request: Request) {
  const page = new URL(request.url).searchParams.get("page") ?? undefined;
  return respond(async (token) => {
    const result = await alerts(token, page);
    // Someone is signed in, so waiting messages to customers can go out now.
    drainLater();
    return result;
  });
}
export function POST(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  return respond(async (token) =>
    markRead(
      token,
      JSON.parse(new TextDecoder().decode(await readBody(request, 200))),
    ),
  );
}
