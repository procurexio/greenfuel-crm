"use server";
import { report } from "@/lib/server/errors";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { cookieName } from "@/features/auth/server/config";
import { changeRtp } from "@/features/rtp/service";
import { RuleError } from "@/features/admin/schemas";
export async function saveRtp(data: FormData) {
  let result;
  try {
    result = await changeRtp(
      (await cookies()).get(cookieName)?.value ?? "",
      Object.fromEntries(data),
    );
  } catch (error) {
    if (error instanceof RuleError) return error.message;
    if (error instanceof ZodError)
      return "Check your reason, remarks and review confirmation.";
    report(error, "Plant repair request");
    return "Unable to save. Refresh to check access, assignment and current request status.";
  }
  for (const path of ["/", "/my-complaints", "/complaints", "/complaints/rtp"])
    revalidatePath(path);
  redirect(
    result.action === "submit"
      ? "/my-complaints?id=" + result.id
      : "/complaints?id=" + result.id,
  );
}
