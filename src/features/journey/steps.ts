import type { Grant } from "../auth/identity";
// The single answer to "what happens next, and who does it?" for every screen, list and role.
export type Owner = "Admin" | "Engineer" | "Team" | "BRC";
export const ownerRole: Record<Owner, Grant["role"]> = {
  Admin: "PLANT_ADMIN",
  Engineer: "FIELD_ENGINEER",
  Team: "PLANT_TEAM",
  BRC: "BRC",
};
export const ownerName: Record<Owner, string> = {
  Admin: "Plant Admin",
  Engineer: "Field Engineer",
  Team: "Plant Team",
  BRC: "Repair Centre (BRC)",
};
export type Facts = {
  status: string;
  portal: boolean;
  customer: boolean;
  unit: boolean;
  // Every serial observation agrees with the linked unit, or a decision settled it.
  verified: boolean;
  reported: boolean;
  observed: string | null;
  grn: boolean;
  dc: boolean;
  plan: boolean;
  started?: boolean;
};
export type Step = {
  key: string;
  owner: Owner;
  // Imperative, for the person who acts.
  title: string;
  help: string;
  button: string;
  // Shown to everybody else.
  waiting: string;
};
function step(
  owner: Owner,
  key: string,
  title: string,
  button: string,
  help: string,
  waiting: string,
): Step {
  return { owner, key, title, button, help, waiting };
}
const identify = (reason: string) =>
  step(
    "Admin",
    "identify",
    "Identify the product",
    "Link product",
    reason,
    "Plant Admin is identifying the product",
  );
const check = step(
  "Admin",
  "serial",
  "Check the serial number",
  "Check serial",
  "The serial seen on the product does not match our record. Decide which one is right.",
  "Plant Admin is checking the serial number",
);
const plain: Record<string, Step> = {
  ASSIGNED: step(
    "Engineer",
    "schedule",
    "Schedule the visit",
    "Schedule visit",
    "Call the customer, agree a date and save it here.",
    "Engineer is arranging a visit",
  ),
  VISIT_SCHEDULED: step(
    "Engineer",
    "report",
    "Visit the customer and record the result",
    "Record visit",
    "Inspect the product, then answer a few short questions.",
    "Engineer visit is scheduled",
  ),
  CUSTOMER_UNAVAILABLE: step(
    "Engineer",
    "schedule",
    "Arrange another visit",
    "Schedule visit",
    "The customer was not available last time. Call and agree a new date.",
    "Customer was not available. Engineer is arranging another visit",
  ),
  FOLLOW_UP: step(
    "Engineer",
    "schedule",
    "Arrange the next visit",
    "Schedule visit",
    "This case needs another visit. Agree a date and save it here.",
    "Engineer is arranging the next visit",
  ),
  RTP_RECOMMENDED: step(
    "Engineer",
    "request",
    "Ask for plant repair approval",
    "Send request",
    "You recommended plant repair. Send the request to the Plant Admin.",
    "Engineer is sending the plant repair request",
  ),
  RTP_PENDING: step(
    "Admin",
    "approve",
    "Approve or reject plant repair",
    "Review request",
    "The engineer wants this product brought to the plant for repair.",
    "Plant Admin is reviewing the plant repair request",
  ),
  RTP_APPROVED: step(
    "Team",
    "plan",
    "Arrange how the product will come in",
    "Arrange return",
    "Call the customer. Choose pickup or customer drop-off and agree a date.",
    "Plant Team is arranging the return",
  ),
  PICKUP_PENDING: step(
    "Team",
    "pickup",
    "Collect the product",
    "Record pickup",
    "Record the pickup when you have the product, or note why it failed.",
    "Plant Team is collecting the product",
  ),
  DROP_OFF_PENDING: step(
    "Team",
    "gate",
    "Receive the product at the gate",
    "Record receipt",
    "When the customer arrives, check the serial number and condition.",
    "Waiting for the customer to drop off the product",
  ),
  PICKED_UP: step(
    "Team",
    "gate",
    "Receive the product at the gate",
    "Record receipt",
    "The product is on its way. Check the serial number and condition on arrival.",
    "Product is on its way to the plant",
  ),
  HANDED_OVER: step(
    "BRC",
    "inspect",
    "Start the diagnosis",
    "Start diagnosis",
    "The product is with you. Start when a technician begins the inspection.",
    "Repair Centre has the product",
  ),
  DIAGNOSIS: step(
    "BRC",
    "diagnose",
    "Record what is wrong",
    "Record diagnosis",
    "Note the fault, its likely cause and the repair you recommend.",
    "Repair Centre is finding the fault",
  ),
  WAITING_PARTS: step(
    "BRC",
    "resume",
    "Continue when the parts arrive",
    "Resume repair",
    "The repair is paused for spare parts. Resume once they are in hand.",
    "Repair is waiting for spare parts",
  ),
  QC_PENDING: step(
    "BRC",
    "pass",
    "Do the quality check",
    "Record quality check",
    "Test the repaired product. A failed check sends it back for rework.",
    "Quality check is pending",
  ),
  REWORK: step(
    "BRC",
    "start",
    "Start the rework",
    "Start rework",
    "The quality check failed. Repair the product again.",
    "Quality check failed. Repair Centre is reworking the product",
  ),
  QC_PASSED: step(
    "BRC",
    "ready",
    "Mark the product ready to send",
    "Mark ready",
    "The quality check passed. Confirm the product can be sent back.",
    "Quality check passed",
  ),
  REPAIR_REVIEW: step(
    "Admin",
    "repair-decision",
    "Decide what happens to this repair",
    "Decide",
    "The Repair Centre needs your decision before it can continue.",
    "Plant Admin is deciding how to continue the repair",
  ),
  DISPATCHED: step(
    "BRC",
    "deliver",
    "Confirm the delivery",
    "Confirm delivery",
    "Check with the courier or the customer that the product arrived.",
    "Product is on its way to the customer",
  ),
};
export function nextStep(c: Facts): Step | null {
  const { status } = c;
  switch (status) {
    case "CLOSED":
      return null;
    case "NEW":
      if (!c.customer)
        return step(
          "Admin",
          "customer",
          "Verify the customer",
          "Verify customer",
          "A dealer sent this complaint. Match it to a customer or add a new one.",
          "Plant Admin is verifying the customer",
        );
      if (c.portal && !c.unit)
        return c.reported
          ? step(
              "Admin",
              "product",
              "Verify the product",
              "Verify product",
              "Link the serial number the dealer gave, or register the unit if it is new.",
              "Plant Admin is verifying the product",
            )
          : step(
              "Admin",
              "product",
              "Verify the product, or send an engineer to read the serial",
              "Continue",
              "The dealer gave no serial number. Link it if you know it. Otherwise assign an engineer to read it on site.",
              "Plant Admin is verifying the product",
            );
      return step(
        "Admin",
        "assign",
        "Assign an engineer",
        "Assign engineer",
        "Choose who will visit the customer.",
        "Plant Admin is assigning an engineer",
      );
    case "FOLLOW_UP":
      if (c.portal && !c.unit && c.observed)
        return step(
          "Admin",
          "product",
          "Confirm the serial number the engineer found",
          "Confirm product",
          "The engineer read the serial on site. Link or register that unit so service can continue.",
          "Plant Admin is confirming the serial number you found",
        );
      return plain.FOLLOW_UP;
    case "RESOLVED_SITE":
    case "DELIVERED":
      if (!c.unit)
        return identify(
          "The work is done. Link the product so the complaint can be closed.",
        );
      if (!c.verified) return check;
      return step(
        "Admin",
        "close",
        "Review and close the complaint",
        "Review and close",
        status === "DELIVERED"
          ? "The product was delivered. Check the record and close the case."
          : "The engineer solved the problem on site. Check the record and close the case.",
        "Plant Admin is reviewing the case for closure",
      );
    case "RECEIVED":
      if (!c.grn)
        return step(
          "Team",
          "grn",
          "Enter the goods receipt number (GRN)",
          "Enter GRN",
          "Enter the GRN issued for this product.",
          "Plant Team is entering the GRN",
        );
      if (!c.unit)
        return identify(
          "The product is at the plant. Link it to a registered unit so repair can start.",
        );
      if (!c.verified) return check;
      return step(
        "Team",
        "handover",
        "Hand the product to the Repair Centre",
        "Record handover",
        "Give the product to a Repair Centre employee and record who took it.",
        "Plant Team is handing the product to the Repair Centre",
      );
    case "REPAIR":
      return c.started
        ? step(
            "BRC",
            "complete",
            "Finish the repair",
            "Update repair",
            "Record work and parts as you go. Complete the repair when it is done.",
            "Repair is in progress",
          )
        : step(
            "BRC",
            "start",
            "Start the repair",
            "Start repair",
            "The diagnosis is saved. Start when the technician begins work.",
            "Repair Centre is about to start the repair",
          );
    case "READY_DISPATCH":
      if (!c.dc)
        return step(
          "BRC",
          "dc",
          "Enter the delivery challan",
          "Enter challan",
          "Confirm the customer's address and enter the challan number.",
          "Repair Centre is preparing the delivery challan",
        );
      if (!c.plan)
        return step(
          "BRC",
          "prepare",
          "Book the courier",
          "Add courier details",
          "Pack the product, book the courier and enter the tracking number.",
          "Repair Centre is booking the courier",
        );
      return step(
        "BRC",
        "dispatch",
        "Hand the product to the courier",
        "Record dispatch",
        "Check the serial number once more when the courier collects it.",
        "Product is packed and waiting for the courier",
      );
  }
  return plain[status] ?? null;
}
export type Phase = {
  title: string;
  state: "done" | "current" | "next" | "stopped";
};
const plant = [
  "Registered",
  "Site visit",
  "Approval",
  "Return to plant",
  "Repair",
  "Dispatch",
  "Closed",
];
const site = ["Registered", "Site visit", "Resolved", "Closed"];
const position: Record<string, number> = {
  NEW: 0,
  RTP_PENDING: 2,
  RTP_APPROVED: 3,
  PICKUP_PENDING: 3,
  DROP_OFF_PENDING: 3,
  PICKED_UP: 3,
  RECEIVED: 3,
  HANDED_OVER: 4,
  DIAGNOSIS: 4,
  REPAIR: 4,
  WAITING_PARTS: 4,
  QC_PENDING: 4,
  REWORK: 4,
  QC_PASSED: 4,
  REPAIR_REVIEW: 4,
  READY_DISPATCH: 5,
  DISPATCHED: 5,
  DELIVERED: 6,
};
// The long route appears once plant repair is requested, so a simple site repair stays simple.
export function phases(
  status: string,
  approved: boolean,
  outcome?: string | null,
): Phase[] {
  const route =
    approved || (position[status] ?? 0) > 1 || status === "RTP_RECOMMENDED"
      ? plant
      : site;
  if (status === "CLOSED") {
    if (outcome === "CANCELLED" || outcome === "SETTLED")
      return [
        { title: "Registered", state: "done" },
        {
          title:
            outcome === "CANCELLED" ? "Cancelled" : "Settled without return",
          state: "stopped",
        },
      ];
    return route.map((title) => ({ title, state: "done" }));
  }
  const at =
    status === "RESOLVED_SITE"
      ? 2
      : status === "RTP_RECOMMENDED"
        ? 2
        : (position[status] ?? 1);
  return route.map((title, i) => ({
    title,
    state: i < at ? "done" : i === at ? "current" : "next",
  }));
}
// Every business status needs an owner. Tests use this list to prove no stage is a dead end.
export const everyStatus = [
  "NEW",
  "RESOLVED_SITE",
  "DELIVERED",
  "RECEIVED",
  "REPAIR",
  "READY_DISPATCH",
  ...Object.keys(plain),
];
