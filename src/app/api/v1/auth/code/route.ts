import {
  confirmCode,
  resendCode,
  waiting,
} from "@/features/auth/server/second-step";
import { signedIn } from "@/features/mobile/session";
import { open } from "@/lib/server/api";
// The second step of the administrator. Without a code it sends a new one.
export function POST(request: Request) {
  return open(request, async (body) => {
    const challenge = String(body.challenge ?? "");
    if (body.code !== undefined)
      return signedIn(await confirmCode(challenge, String(body.code)));
    const next = await resendCode(challenge);
    return { challenge: next, sentTo: (await waiting(next))?.sentTo ?? "" };
  });
}
