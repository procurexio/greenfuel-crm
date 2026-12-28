import { changeOwnPassword } from "@/features/auth/server/service";
import { signedIn } from "@/features/mobile/session";
import { write } from "@/lib/server/api";
// Every earlier session ends, so the answer carries the token of a new one.
export function POST(request: Request) {
  return write(request, async ({ token }, body) =>
    Response.json(await signedIn(await changeOwnPassword(token, body)), {
      headers: { "Cache-Control": "private, no-store" },
    }),
  );
}
