"use server";
import { destination } from "@/features/auth/destination";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { RuleError } from "@/features/admin/schemas";
import { report } from "@/lib/server/errors";
import {
  cookieName,
  cookieOptions,
  stepCookie,
  stepOptions,
} from "@/features/auth/server/config";
import { confirmCode, resendCode } from "@/features/auth/server/second-step";
import {
  beginSignIn,
  currentEmployee,
  logout,
} from "@/features/auth/server/service";
import { preferences } from "@/features/account/preferences";
async function enter(token: string, wanted: FormDataEntryValue | null) {
  (await cookies()).set(cookieName, token, cookieOptions);
  const next = destination(wanted);
  const user = next === "/" ? await currentEmployee(token) : null;
  return user ? (await preferences(user)).start : next;
}
export async function signIn(_: string, form: FormData) {
  const loginKey = form.get("loginKey"),
    password = form.get("password");
  if (typeof loginKey !== "string" || !loginKey.trim())
    return "Enter your login ID or email.";
  if (!password) return "Enter your password.";
  let next;
  try {
    const result = await beginSignIn({ loginKey, password });
    if (!result)
      return "Sign-in failed. Check your login ID or email and your password, or try again later.";
    if ("token" in result) next = await enter(result.token, form.get("next"));
    else {
      (await cookies()).set(stepCookie, result.challenge, stepOptions);
      next =
        "/login/code?" +
        new URLSearchParams({ next: destination(form.get("next")) });
    }
  } catch (error) {
    if (error instanceof RuleError) return error.message;
    report(error, "Sign in");
    return "Sign-in is temporarily unavailable. Please try again later.";
  }
  redirect(next);
}
// The second step.
export async function confirm(_: string, form: FormData) {
  let next;
  try {
    const jar = await cookies();
    const token = await confirmCode(
      jar.get(stepCookie)?.value ?? "",
      String(form.get("code") ?? ""),
    );
    jar.delete({ name: stepCookie, path: stepOptions.path });
    next = await enter(token, form.get("next"));
  } catch (error) {
    if (error instanceof RuleError) return error.message;
    report(error, "Sign in, second step");
    return "Sign-in is temporarily unavailable. Please try again later.";
  }
  redirect(next);
}
export async function sendAgain() {
  try {
    const jar = await cookies();
    jar.set(
      stepCookie,
      await resendCode(jar.get(stepCookie)?.value ?? ""),
      stepOptions,
    );
    return "A new code is on its way. The earlier one no longer works.";
  } catch (error) {
    if (error instanceof RuleError) return error.message;
    report(error, "Sign in, new code");
    return "No code was sent. Please try again later.";
  }
}
export async function signOut() {
  const jar = await cookies();
  try {
    await logout(jar.get(cookieName)?.value);
  } catch {
    redirect("/account?retry=1");
  }
  jar.delete(cookieName);
  redirect("/login");
}
