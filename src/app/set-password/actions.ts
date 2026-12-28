"use server";
import { report } from "@/lib/server/errors";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { RuleError } from "@/features/admin/schemas";
import { choosePassword } from "@/features/passwords/service";
export async function savePassword(data: FormData): Promise<string> {
  try {
    await choosePassword(Object.fromEntries(data));
  } catch (error) {
    if (error instanceof RuleError) return error.message;
    if (error instanceof ZodError)
      return "Use a password of 15 to 256 characters.";
    report(error, "Choose password");
    return "Your password was not saved. Please try again.";
  }
  redirect("/login?saved=1");
}
