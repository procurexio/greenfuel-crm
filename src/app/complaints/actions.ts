"use server";
import { report } from "@/lib/server/errors";
import { verifyIntake } from "@/features/dealer-intake/review";
import { escalate } from "@/features/sla/service";
import { decide } from "@/features/decisions/service";
import { actions as decisions } from "@/features/decisions/schemas";
import { review } from "@/features/complaints/lifecycle";

import { adminToken } from "@/features/admin/server";
import { RuleError } from "@/features/admin/schemas";
import { manageAssignment } from "@/features/assignments/service";
import { saveComplaint } from "@/features/complaints/service";
import { lookup } from "@/features/complaints/repository";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
export async function search(
  plant: string,
  kind: "customer" | "unit",
  value: string,
  page = 1,
) {
  const token = await adminToken("complaints.read");
  try {
    return await lookup(token, plant, kind, value, page);
  } catch {
    return null;
  }
}
export async function save(form: FormData) {
  const token = await adminToken("complaints.read");
  let id;
  try {
    const command =
      form.get("action") === "escalate"
        ? escalate
        : form.get("action") === "verify"
          ? verifyIntake
          : ["close", "reopen", "cancel", "settle"].includes(
                String(form.get("action")),
              )
            ? review
            : ["assign", "recover"].includes(String(form.get("action")))
              ? manageAssignment
              : decisions.includes(String(form.get("action")))
                ? decide
                : saveComplaint;
    id = await command(token, Object.fromEntries(form));
  } catch (e) {
    if (e instanceof RuleError) return e.message;
    if (e instanceof ZodError)
      return (
        "Check these fields: " +
        [...new Set(e.issues.map((i) => i.path.join(" ") || i.message))].join(
          ", ",
        )
      );
    report(e, "Complaint " + String(form.get("action")));
    return "Unable to save. Check your plant, references and serial or refresh if this record changed.";
  }
  for (const path of [
    "/",
    "/complaints/pending",
    "/incoming",
    "/returns",
    "/my-complaints",
    "/complaints",
  ])
    revalidatePath(path);
  redirect("/complaints?id=" + id);
}
