"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { cookieName } from "@/features/auth/server/config";
import { finishWelcome } from "@/features/onboarding/service";
export async function startWork() {
  await finishWelcome((await cookies()).get(cookieName)?.value ?? "");
  revalidatePath("/");
}
