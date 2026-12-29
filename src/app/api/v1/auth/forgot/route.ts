import type { Forgot } from "@/features/mobile/contract";
import { forgot, mailReady } from "@/features/passwords/service";
import { report } from "@/lib/server/errors";
import { open } from "@/lib/server/api";
import { after } from "next/server";
// Always the same answer, so nobody learns which accounts exist.
export function POST(request: Request) {
  return open(request, async (body) => {
    after(() =>
      forgot(body.loginKey).catch((e) => report(e, "Forgot password")),
    );
    return { available: mailReady() } satisfies Forgot;
  });
}
