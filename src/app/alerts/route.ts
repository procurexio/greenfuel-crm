import { alerts, markRead } from "@/features/alerts/service";
import { readBody, sameOrigin } from "@/lib/server/body";
import { respond } from "@/lib/server/respond";
export function GET() {
  return respond((token) => alerts(token));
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
