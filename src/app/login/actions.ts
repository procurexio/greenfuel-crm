"use server";
import { runtimeDatabase } from "@/config/environment";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cookieName, cookieOptions } from "@/features/auth/server/config";
import { authenticate, logout } from "@/features/auth/server/service";

export async function signIn(form: FormData) {
  let token: string | null = null;
  if (runtimeDatabase(process.env)) {
    try {
      token = await authenticate({
        loginKey: form.get("loginKey"),
        password: form.get("password"),
      });
    } catch {
      redirect("/login?unavailable=1");
    }
  }
  if (!token) redirect("/login?denied=1");
  const jar = await cookies();
  jar.set(cookieName, token, cookieOptions);
  redirect("/login");
}
export async function signOut() {
  const jar = await cookies();
  try {
    await logout(jar.get(cookieName)?.value);
  } catch {
    redirect("/login?unavailable=1");
  }
  jar.delete(cookieName);
  redirect("/login");
}
