import { transitions, type Action } from "../repairs/schemas";
import "server-only";
import type { Transaction } from "../auth/server/repository";
import { RuleError } from "../admin/schemas";
import { cancellable } from "./identity";
import {
  assignedStates,
  canSchedule,
  type VisitCommand,
} from "../field-visits/schemas";
type Current = { id: string; version: number; status: string };
async function transition(
  tx: Transaction,
  row: Current,
  actorId: string,
  status: string,
) {
  await tx.complaint.update({
    where: { id: row.id, version: row.version, status: row.status },
    data: { status, version: { increment: 1 } },
    select: { id: true },
  });
  await tx.complaintStatusEvent.create({
    data: { complaintId: row.id, actorId, status },
  });
}
export function transitionToAssigned(
  tx: Transaction,
  row: Current,
  actorId: string,
  transfer: boolean,
) {
  if (
    transfer
      ? row.status === "CLOSED" || !assignedStates.some((s) => s === row.status)
      : row.status !== "NEW"
  )
    throw new RuleError("Refresh to review the current complaint status.");
  return transition(tx, row, actorId, transfer ? row.status : "ASSIGNED");
}
export function transitionVisit(
  tx: Transaction,
  row: Current,
  actorId: string,
  command: VisitCommand,
) {
  if (
    command.kind === "schedule"
      ? !canSchedule(row.status)
      : row.status !== "VISIT_SCHEDULED"
  )
    throw new RuleError("Refresh to review the current visit.");
  return transition(
    tx,
    row,
    actorId,
    command.kind === "report" ? command.outcome : "VISIT_SCHEDULED",
  );
}
export function transitionRtp(
  tx: Transaction,
  row: Current,
  actorId: string,
  action: "submit" | "approve" | "reject",
) {
  if (row.status !== (action === "submit" ? "RTP_RECOMMENDED" : "RTP_PENDING"))
    throw new RuleError("Refresh to review the current plant repair request.");
  return transition(
    tx,
    row,
    actorId,
    { submit: "RTP_PENDING", approve: "RTP_APPROVED", reject: "FOLLOW_UP" }[
      action
    ],
  );
}
export function transitionReturn(
  tx: Transaction,
  row: Current,
  actorId: string,
  kind: import("../plant-receipts/schemas").Movement["kind"],
  mode: string,
) {
  const status = {
    plan: mode === "pickup" ? "PICKUP_PENDING" : "DROP_OFF_PENDING",
    failed: "PICKUP_PENDING",
    pickup: "PICKED_UP",
    gate: "RECEIVED",
    grn: "RECEIVED",
    handover: "HANDED_OVER",
  }[kind];
  return transition(tx, row, actorId, status);
}
export function transitionRepair(
  tx: Transaction,
  row: Current,
  actorId: string,
  kind: Action,
  started: boolean,
) {
  const next = transitions(row.status, started)[kind];
  if (!next) throw new RuleError("Refresh to review the latest repair stage.");
  return transition(tx, row, actorId, next);
}
export function transitionDispatch(
  tx: Transaction,
  row: Current,
  actorId: string,
  confirmed: boolean,
) {
  if (row.status !== "READY_DISPATCH")
    throw new RuleError("Dispatch requires current repair readiness.");
  if (confirmed) return transition(tx, row, actorId, "DISPATCHED");
  return tx.complaint.update({
    where: { id: row.id, version: row.version, status: row.status },
    data: { version: { increment: 1 } },
    select: { id: true },
  });
}
export function transitionLifecycle(
  tx: Transaction,
  row: Current,
  actorId: string,
  next: string,
) {
  const allowed: Record<string, string[]> = {
    DISPATCHED: ["DELIVERED"],
    DELIVERED: ["CLOSED"],
    RESOLVED_SITE: ["CLOSED"],
  };
  if (!allowed[row.status]?.includes(next))
    throw new RuleError("Review the latest complaint stage.");
  return transition(tx, row, actorId, next);
}
// Cancellation and settlement end a case early. The caller checks permission and records the outcome.
export function transitionEarlyClosure(
  tx: Transaction,
  row: Current,
  actorId: string,
  outcome: "CANCELLED" | "SETTLED",
) {
  const from =
    outcome === "CANCELLED" ? cancellable : ["REPAIR_REVIEW", "DISPATCHED"];
  if (!from.includes(row.status))
    throw new RuleError(
      outcome === "CANCELLED"
        ? "This complaint can no longer be cancelled. The product is already with the plant or a decision is pending."
        : "Settlement needs a repair review or a shipment in transit.",
    );
  return transition(tx, row, actorId, "CLOSED");
}
export function transitionReopened(
  tx: Transaction,
  row: Current,
  actorId: string,
  stage: string,
) {
  if (row.status !== "CLOSED")
    throw new RuleError("Only a closed complaint can be reopened.");
  return transition(tx, row, actorId, stage);
}
export function transitionDecision(
  tx: Transaction,
  row: Current,
  actorId: string,
  kind: "review.repair" | "review.return" | "visit.again",
) {
  const [from, to] = {
    "review.repair": ["REPAIR_REVIEW", "DIAGNOSIS"],
    "review.return": ["REPAIR_REVIEW", "READY_DISPATCH"],
    "visit.again": ["RESOLVED_SITE", "FOLLOW_UP"],
  }[kind];
  if (row.status !== from)
    throw new RuleError("Refresh to review the current complaint stage.");
  return transition(tx, row, actorId, to);
}
