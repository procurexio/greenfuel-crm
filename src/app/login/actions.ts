"use server";
import { destination } from "@/features/auth/destination";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cookieName, cookieOptions } from "@/features/auth/server/config";
import {
  authenticate,
  currentEmployee,
  logout,
} from "@/features/auth/server/service";
import { preferences } from "@/features/account/preferences";
export async function signIn(_: string, form: FormData) {
  const loginKey = form.get("loginKey"),
    password = form.get("password");
  if (typeof loginKey !== "string" || !loginKey.trim())
    return "Enter your login ID or email.";
  if (!password) return "Enter your password.";
  let next = destination(form.get("next"));
  try {
    const token = await authenticate({ loginKey, password });
    if (!token)
      return "Sign-in failed. Check your login ID or email and your password, or try again later.";
    (await cookies()).set(cookieName, token, cookieOptions);
    const user = next === "/" ? await currentEmployee(token) : null;
    if (user) next = (await preferences(user)).start;
  } catch {
    return "Sign-in is temporarily unavailable. Please try again later.";
  }
  redirect(next);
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
