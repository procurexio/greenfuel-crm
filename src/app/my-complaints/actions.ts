"use server";
import { report } from "@/lib/server/errors";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { cookieName } from "@/features/auth/server/config";
import { RuleError } from "@/features/admin/schemas";
import { recordVisit } from "@/features/field-visits/submit";
export async function submitVisit(data: FormData) {
  const token = (await cookies()).get(cookieName)?.value ?? "";
  let id;
  try {
    id = await recordVisit(token, Object.fromEntries(data));
  } catch (e) {
    if (e instanceof RuleError) return e.message;
    if (e instanceof ZodError) return e.issues.map((i) => i.message).join(" ");
    report(e, "Engineer visit");
    return "Could not save. Refresh to check the current assignment and visit.";
  }
  revalidatePath("/");
  revalidatePath("/complaints");
  revalidatePath("/my-complaints");
  redirect("/my-complaints?id=" + id);
}
