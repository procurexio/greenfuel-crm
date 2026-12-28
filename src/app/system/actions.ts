"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { cookieName } from "@/features/auth/server/config";
import { solve } from "@/features/system/service";
export async function solveError(form: FormData) {
  try {
    await solve((await cookies()).get(cookieName)?.value ?? "", form.get("id"));
  } catch {
    return "Not saved. Refresh the page and try again.";
  }
  revalidatePath("/system");
  return "";
}
