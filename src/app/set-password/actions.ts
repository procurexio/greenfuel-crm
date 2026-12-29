"use server";
import { report } from "@/lib/server/errors";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { RuleError } from "@/features/admin/schemas";
import { choosePassword } from "@/features/passwords/service";
import { firstInstall } from "@/features/releases/service";
export async function savePassword(data: FormData): Promise<string> {
  let next = "/login?saved=1";
  try {
    const { id, invited } = await choosePassword(Object.fromEntries(data));
    if (invited) {
      next = "/login?saved=new";
      // The password is saved already. Without the app page they simply sign in.
      next =
        (await firstInstall(id).catch((e) =>
          report(e, "First install link"),
        )) || next;
    }
  } catch (error) {
    if (error instanceof RuleError) return error.message;
    if (error instanceof ZodError)
      return "Use a password of 15 to 256 characters.";
    report(error, "Choose password");
    return "Your password was not saved. Please try again.";
  }
  redirect(next);
}
