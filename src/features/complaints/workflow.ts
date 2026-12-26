import "server-only";
import type { Transaction } from "../auth/server/repository";
import { RuleError } from "../admin/schemas";
export async function transitionToAssigned(
  tx: Transaction,
  row: { id: string; version: number; status: string },
  actorId: string,
  transfer: boolean,
) {
  if (row.status !== (transfer ? "ASSIGNED" : "NEW"))
    throw new RuleError("Refresh to review the current complaint status.");
  const status = "ASSIGNED";
  await tx.complaint.update({
    where: { id: row.id, version: row.version, status: row.status },
    data: { status, version: { increment: 1 } },
    select: { id: true },
  });
  await tx.complaintStatusEvent.create({
    data: { complaintId: row.id, actorId, status },
  });
}
