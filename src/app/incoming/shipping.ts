"use server";
import { report } from "@/lib/server/errors";
import { deliver } from "@/features/complaints/lifecycle";
import { deliveryProblem } from "@/features/decisions/service";

import { cookies } from "next/headers";
import { cookieName } from "@/features/auth/server/config";
import { recordShipping } from "@/features/dispatch/service";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { RuleError } from "@/features/admin/schemas";
import { ZodError } from "zod";
export async function saveShipping(form: FormData) {
  let id;
  try {
    id = await (
      form.get("kind") === "deliver"
        ? deliver
        : form.get("kind") === "problem"
          ? deliveryProblem
          : recordShipping
    )((await cookies()).get(cookieName)?.value ?? "", Object.fromEntries(form));
  } catch (e) {
    if (e instanceof RuleError) return e.message;
    if (e instanceof ZodError)
      return (
        "Check these fields: " +
        [...new Set(e.issues.map((i) => i.path.join(" ") || i.message))].join(
          ", ",
        )
      );
    report(e, "Repair Centre");
    return "Unable to record. Check access, duplicate references and current status before retrying.";
  }
  for (const p of [
    "/",
    "/returns",
    "/incoming",
    "/complaints",
    "/my-complaints",
  ])
    revalidatePath(p);
  redirect("/incoming?id=" + id);
}
