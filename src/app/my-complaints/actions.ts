"use server";
import { report } from "@/lib/server/errors";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { cookieName } from "@/features/auth/server/config";
import { RuleError } from "@/features/admin/schemas";
import { saveVisit } from "@/features/field-visits/service";
import { queue } from "@/features/assignments/queue";
import { changeRtp } from "@/features/rtp/service";
// Recommending plant repair and requesting it are one decision for the engineer.
// If sending fails, the visit is safe and the case page offers the request again.
async function requestRepair(token: string, id: string) {
  const { visits } = await queue(token, { id });
  const latest = visits?.history[0];
  if (!visits || latest?.outcome !== "RTP_RECOMMENDED") return;
  await changeRtp(token, {
    id,
    action: "submit",
    assignmentId: visits.assignmentId,
    version: visits.version,
    visitId: latest.id,
    reason: latest.reason,
    remarks: latest.remarks ?? "",
  });
}
export async function submitVisit(data: FormData) {
  const token = (await cookies()).get(cookieName)?.value ?? "";
  let id;
  try {
    id = await saveVisit(token, Object.fromEntries(data));
  } catch (e) {
    if (e instanceof RuleError) return e.message;
    if (e instanceof ZodError) return e.issues.map((i) => i.message).join(" ");
    report(e, "Engineer visit");
    return "Could not save. Refresh to check the current assignment and visit.";
  }
  if (data.get("outcome") === "RTP_RECOMMENDED")
    await requestRepair(token, id).catch(() => undefined);
  revalidatePath("/");
  revalidatePath("/complaints");
  revalidatePath("/my-complaints");
  redirect("/my-complaints?id=" + id);
}
