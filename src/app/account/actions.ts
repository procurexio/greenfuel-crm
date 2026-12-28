"use server";
import { report } from "@/lib/server/errors";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { RuleError } from "@/features/admin/schemas";
import { endOtherSessions } from "@/features/account/service";
import { remember } from "@/features/account/preferences";
import { cookieName, cookieOptions } from "@/features/auth/server/config";
import { changeOwnPassword } from "@/features/auth/server/service";
import { viewer } from "@/features/auth/server/viewer";
async function session() {
  const token = (await cookies()).get(cookieName)?.value;
  const user = await viewer();
  if (!token || !user) redirect("/login");
  return { token, user };
}
export async function savePassword(data: FormData) {
  const { token } = await session();
  try {
    const next = await changeOwnPassword(token, Object.fromEntries(data));
    (await cookies()).set(cookieName, next, cookieOptions);
  } catch (error) {
    if (error instanceof RuleError) return error.message;
    if (error instanceof ZodError)
      return "Use a new password of 15 to 256 characters.";
    report(error, "Change password");
    return "Your password was not changed. Try again or contact your administrator.";
  }
  redirect("/account?tab=security&done=password");
}
export async function endSession(data: FormData) {
  const { token } = await session();
  try {
    await endOtherSessions(token, Object.fromEntries(data));
  } catch {
    return "Could not sign out the other session. Refresh the page and try again.";
  }
  redirect("/account?tab=security&done=session");
}
export async function saveSettings(data: FormData): Promise<string> {
  const { user } = await session();
  await remember(user, Object.fromEntries(data));
  redirect("/account?tab=settings&done=settings");
}
