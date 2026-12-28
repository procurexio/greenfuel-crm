import { RuleError } from "@/features/admin/schemas";
import { waiting } from "@/features/auth/server/second-step";
import { beginSignIn } from "@/features/auth/server/service";
import type { SignInResult } from "@/features/mobile/contract";
import { signedIn } from "@/features/mobile/session";
import { open } from "@/lib/server/api";
export function POST(request: Request) {
  return open(request, async (body): Promise<SignInResult> => {
    const { loginKey, password } = body;
    const result = await beginSignIn({ loginKey, password });
    if (!result)
      throw new RuleError(
        "Sign-in failed. Check your login ID or email and your password, or try again later.",
      );
    if ("token" in result) return signedIn(result.token);
    const { challenge } = result;
    return { challenge, sentTo: (await waiting(challenge))?.sentTo ?? "" };
  });
}
