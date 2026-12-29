"use server";
import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { RuleError } from "@/features/admin/schemas";
import { adminToken } from "@/features/admin/server";
import { changePush } from "@/features/push/manage";
import { changeRelease } from "@/features/releases/service";
import { report } from "@/lib/server/errors";
async function run(work: (token: string) => Promise<unknown>) {
  const token = await adminToken();
  try {
    await work(token);
  } catch (error) {
    if (error instanceof RuleError) return error.message;
    if (error instanceof ZodError) return "Check the version, build and file.";
    if ((error as { code?: string })?.code === "P2002")
      return "This build number is already in use.";
    report(error, "Mobile app settings");
    return "Nothing was changed. Refresh the page and try again.";
  }
  revalidatePath("/administration/app");
  return "";
}
export const saveRelease = async (data: FormData) =>
  run((token) => changeRelease(token, Object.fromEntries(data)));
export const savePush = async (data: FormData) =>
  run((token) => changePush(token, Object.fromEntries(data)));
