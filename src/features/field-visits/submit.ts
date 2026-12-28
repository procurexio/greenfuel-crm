import "server-only";
import { queue } from "../assignments/queue";
import { changeRtp } from "../rtp/service";
import { saveVisit } from "./service";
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
export async function recordVisit(
  token: string,
  input: Record<string, unknown>,
) {
  const id = await saveVisit(token, input);
  if (input.outcome === "RTP_RECOMMENDED")
    await requestRepair(token, id).catch(() => undefined);
  return id;
}
