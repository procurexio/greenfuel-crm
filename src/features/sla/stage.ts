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
  ASSIGNED: "Awaiting field visit",
  RTP_APPROVED: "Arrange return",
  PICKUP_PENDING: "Awaiting collection",
  DROP_OFF_PENDING: "Awaiting customer drop-off",
  PICKED_UP: "Awaiting gate receipt",
  HANDED_OVER: "Awaiting diagnosis",
  RESOLVED_SITE: "Pending closure",
  DELIVERED: "Pending closure",
  QC_PASSED: "Prepare dispatch",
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
      ? "Pending customer verification"
      : !c.unitId
        ? "Pending product verification"
        : "Awaiting engineer assignment";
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
    if (gate && gate.verification !== "Matched") {
      team = "Plant Admin";
      title = "Pending serial verification";
    } else if (grn) {
      title = "Pending BRC handover";
      since = grn.recordedAt;
    } else if (gate) title = "Pending GRN";
  }
  return { team, title, days: since ? elapsedDays(since, now) : null };
}
