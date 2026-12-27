const definitions = {
  ENGINEER_ASSIGNED: {
    type: "ENGINEER_ASSIGNED",
    title: "New complaint assigned",
    roles: ["Engineer"],
    copy: "Review the assignment and arrange the next visit.",
  },
  "dealer.submit": {
    type: "dealer.submit",
    title: "Dealer complaint received",
    roles: ["Admin"],
    copy: "Verify the customer. For unknown serials, assign for inspection only.",
  },
  repeat: {
    type: "repeat",
    title: "Repeat complaint registered",
    roles: ["Admin"],
    copy: "Review the previous service history and new report.",
  },
  "visit.schedule": {
    type: "visit.schedule",
    title: "Visit scheduled",
    roles: ["Admin"],
    copy: "Review the planned service date.",
  },
  "visit.reschedule": {
    type: "visit.reschedule",
    title: "Visit rescheduled",
    roles: ["Admin"],
    copy: "Review the updated appointment.",
  },
  CUSTOMER_UNAVAILABLE: {
    type: "CUSTOMER_UNAVAILABLE",
    title: "Customer unavailable",
    roles: ["Admin"],
    copy: "Review the visit attempt and coordinate a new appointment.",
  },
  FOLLOW_UP: {
    type: "FOLLOW_UP",
    title: "Further visit required",
    roles: ["Admin"],
    copy: "Review the findings and follow-up plan.",
  },
  RESOLVED_SITE: {
    type: "RESOLVED_SITE",
    title: "Resolved at site",
    roles: ["Admin"],
    copy: "Check the resolution evidence before closing.",
  },
  mismatch: {
    type: "mismatch",
    title: "Serial mismatch detected",
    roles: ["Admin"],
    copy: "Check the serial discrepancy before continuing.",
  },
  catalog: {
    type: "catalog",
    title: "Product model required",
    roles: ["IT"],
    copy: "Review the catalog request and associate the approved model.",
  },
  "rtp.submit": {
    type: "rtp.submit",
    title: "RTP approval required",
    roles: ["Admin"],
    copy: "Review the recommendation and record a decision.",
  },
  "rtp.approve": {
    type: "rtp.approve",
    title: "RTP approved",
    roles: ["Engineer"],
    copy: "Review the approved return instructions.",
  },
  "rtp.reject": {
    type: "rtp.reject",
    title: "RTP rejected",
    roles: ["Engineer"],
    copy: "Review the decision before arranging further service.",
  },
  pickup: {
    type: "pickup",
    title: "Pickup pending",
    roles: ["Team"],
    copy: "Review the assigned collection plan.",
  },
  "return.failed": {
    type: "return.failed",
    title: "Pickup unsuccessful",
    roles: ["Admin"],
    copy: "Review the failed collection and next steps.",
  },
  "return.gate": {
    type: "return.gate",
    title: "Product received at plant",
    roles: ["Admin"],
    copy: "Review gate receipt and GRN readiness.",
  },
  serial: {
    type: "serial",
    title: "Receipt requires serial verification",
    roles: ["Admin"],
    copy: "The product was received. Review the observed serial before handover.",
  },
  "return.handover": {
    type: "return.handover",
    title: "Product handed to BRC",
    roles: ["BRC"],
    copy: "Review the incoming product and start diagnosis.",
  },
  "repair.wait": {
    type: "repair.wait",
    title: "Waiting for spare parts",
    roles: ["Admin"],
    copy: "Review the required parts and expected availability.",
  },
  "repair.complete": {
    type: "repair.complete",
    title: "Repair completed",
    roles: ["Admin"],
    copy: "Review completion and pending quality control.",
  },
  "repair.fail": {
    type: "repair.fail",
    title: "Quality check failed",
    roles: ["Admin", "BRC"],
    copy: "Review the failed checks and rework requirements.",
  },
  "repair.ready": {
    type: "repair.ready",
    title: "Ready for dispatch",
    roles: ["BRC"],
    copy: "Review the Delivery Challan and dispatch preparation.",
  },
  "shipping.dispatch": {
    type: "shipping.dispatch",
    title: "Product dispatched",
    roles: ["Admin", "Engineer"],
    copy: "Check the shipment and follow up on delivery.",
  },
  "delivery.confirm": {
    type: "delivery.confirm",
    title: "Product delivered",
    roles: ["Admin"],
    copy: "Review delivery evidence for closure.",
  },
  "complaint.close": {
    type: "complaint.close",
    title: "Complaint closed",
    roles: ["Engineer"],
    copy: "Review the final resolution and closure record.",
  },
  "complaint.reopen": {
    type: "complaint.reopen",
    title: "Complaint reopened",
    roles: ["Engineer", "BRC"],
    copy: "Review the restored stage and outstanding work.",
  },
  SLA_OVERDUE: {
    type: "SLA_OVERDUE",
    title: "Complaint overdue",
    roles: ["Admin", "Engineer"],
    copy: "The complaint reached six elapsed days. Review pending work.",
  },
  SLA_CRITICAL: {
    type: "SLA_CRITICAL",
    title: "Critical delay",
    roles: ["Admin", "Engineer", "BRC", "Team"],
    copy: "The complaint reached eight elapsed days. Review the current blocker.",
  },
  "escalation.raise": {
    type: "escalation.raise",
    title: "Escalation raised",
    roles: ["Designated"],
    copy: "Review the escalation and coordinate follow-up.",
  },
  "escalation.resolve": {
    type: "escalation.resolve",
    title: "Escalation resolved",
    roles: ["Participants"],
    copy: "Review the recorded resolution.",
  },
  "escalation.closure": {
    type: "escalation.closure",
    title: "Escalation ended at closure",
    roles: ["Participants"],
    copy: "Review the final closure record.",
  },
} as const;
export type EventType = keyof typeof definitions;
export const events = Object.values(definitions).map((e) => ({
  ...e,
  template: e.type,
  defaultEnabled: e.type === "ENGINEER_ASSIGNED",
  key: e.type.startsWith("SLA_")
    ? "complaint"
    : e.type === "ENGINEER_ASSIGNED"
      ? "assignment"
      : "audit",
}));
export function policy(type: string) {
  return Object.hasOwn(definitions, type)
    ? definitions[type as EventType]
    : null;
}
export function subject(title: string, reference: string) {
  return ("[GreenFuel CRM] " + title + " — " + reference)
    .replace(/\p{Cc}/gu, " ")
    .slice(0, 180);
}
