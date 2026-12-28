import { labels } from "../field-visits/schemas";
import { elapsedDays } from "./clock";
export const teams = {
  "Plant Admin": [
    "NEW",
    "RTP_PENDING",
    "RESOLVED_SITE",
    "DELIVERED",
    "REPAIR_REVIEW",
  ],
  "Field Engineer": [
    "ASSIGNED",
    "VISIT_SCHEDULED",
    "CUSTOMER_UNAVAILABLE",
    "FOLLOW_UP",
    "RTP_RECOMMENDED",
  ],
  "Plant Team": [
    "RTP_APPROVED",
    "PICKUP_PENDING",
    "PICKED_UP",
    "DROP_OFF_PENDING",
    "RECEIVED",
  ],
  BRC: [
    "HANDED_OVER",
    "DIAGNOSIS",
    "REPAIR",
    "WAITING_PARTS",
    "QC_PENDING",
    "REWORK",
    "QC_PASSED",
    "READY_DISPATCH",
    "DISPATCHED",
  ],
};
const titles: Record<string, string> = {
  ASSIGNED: "Waiting for the visit date",
  RTP_APPROVED: "Return to be arranged",
  PICKUP_PENDING: "Waiting for pickup",
  DROP_OFF_PENDING: "Waiting for customer drop-off",
  PICKED_UP: "On the way to the plant",
  HANDED_OVER: "Waiting for diagnosis",
  RESOLVED_SITE: "Waiting to be closed",
  DELIVERED: "Waiting to be closed",
  QC_PASSED: "To be marked ready",
};
type Workflow = {
  status: string;
  registeredAt: Date;
  customerId: string | null;
  unitId: string | null;
  history: { status: string; occurredAt: Date }[];
  requests: {
    movements: {
      kind: string;
      verification: string | null;
      recordedAt: Date;
    }[];
  }[];
  events: { action: string; occurredAt: Date }[];
  // Set when the linked serial is confirmed, including by a recorded decision.
  verified?: boolean;
};
export function stage(c: Workflow, now: number) {
  const { status } = c;
  let team =
    Object.entries(teams).find(([, list]) => list.includes(status))?.[0] ??
    "Review";
  let title = titles[status] ?? labels[status];
  let since: Date | undefined;
  for (const event of c.history) {
    if (event.status !== status) break;
    since = event.occurredAt;
  }
  if (status === "NEW") {
    title = !c.customerId
      ? "Customer to be verified"
      : !c.unitId
        ? "Product to be verified"
        : "Waiting for an engineer";
    since =
      c.events.find(
        (e) =>
          e.action.startsWith("dealer.verify.") ||
          e.action === "complaint.identify",
      )?.occurredAt ?? c.registeredAt;
  }
  if (status === "RECEIVED") {
    const movements = c.requests[0]?.movements ?? [];
    const gate = movements.find((m) => m.kind === "gate"),
      grn = movements.find((m) => m.kind === "grn");
    if (gate && gate.verification !== "Matched" && !c.verified) {
      team = "Plant Admin";
      title = "Serial number check";
    } else if (grn) {
      title = "Waiting for handover to Repair Centre";
      since = grn.recordedAt;
    } else if (gate) title = "Waiting for GRN";
  }
  return { team, title, days: since ? elapsedDays(since, now) : null };
}
