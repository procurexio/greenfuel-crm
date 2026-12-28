import { repairStages } from "../repairs/schemas";
import { stages } from "../plant-receipts/schemas";
import { z } from "zod";
import { serial } from "../product-units/schemas";
export const outcomes = [
  "CUSTOMER_UNAVAILABLE",
  "FOLLOW_UP",
  "RESOLVED_SITE",
  "RTP_RECOMMENDED",
] as const;
export const assignedStates = [
  "ASSIGNED",
  "VISIT_SCHEDULED",
  ...outcomes,
  "RTP_PENDING",
  "RTP_APPROVED",
  "PICKUP_PENDING",
  "DROP_OFF_PENDING",
  "PICKED_UP",
  "RECEIVED",
  "HANDED_OVER",
  ...Object.keys(repairStages),
] as const;
export const labels: Record<string, string> = {
  RTP_PENDING: "Waiting for plant repair approval",
  ...stages,
  NEW: "New complaint",
  ASSIGNED: "Assigned",
  VISIT_SCHEDULED: "Visit scheduled",
  CUSTOMER_UNAVAILABLE: "Customer not available",
  FOLLOW_UP: "Another visit needed",
  RESOLVED_SITE: "Fixed on site",
  RTP_RECOMMENDED: "Plant repair recommended",
};
export function canSchedule(status: string) {
  return ["ASSIGNED", "CUSTOMER_UNAVAILABLE", "FOLLOW_UP"].includes(status);
}
const optional = z
  .string()
  .trim()
  .max(2000)
  .optional()
  .transform((v) => v || null);
const base = {
  id: z.uuid(),
  assignmentId: z.uuid(),
  version: z.coerce.number().int().positive(),
  reason: optional,
};
const plan = z.object({
  ...base,
  kind: z.enum(["schedule", "reschedule"]),
  plannedDate: z.iso.date(),
  plannedTime: z
    .union([z.iso.time({ precision: -1 }), z.literal("")])
    .optional(),
});
const report = z.object({
  ...base,
  kind: z.literal("report"),
  actualDate: z.iso.date(),
  available: z.enum(["yes", "no"]),
  inspected: z.enum(["yes", "no"]),
  observedSerial: z
    .string()
    .max(256)
    .optional()
    .transform((v) => (v?.trim() ? v : null)),
  condition: optional,
  problem: optional,
  findings: optional,
  repair: optional,
  resolution: optional,
  remarks: optional,
  outcome: z.enum(outcomes),
  followUp: z.union([z.iso.date(), z.literal("")]).optional(),
});
export const visitCommand = z
  .discriminatedUnion("kind", [plan, report])
  .superRefine((v, ctx) => {
    function invalid(field: string, message: string) {
      ctx.addIssue({ code: "custom", path: [field], message });
    }
    if (v.kind !== "report") {
      if (v.kind === "reschedule" && !v.reason)
        invalid("reason", "Give a rescheduling reason.");
      return;
    }
    const absent = v.outcome === "CUSTOMER_UNAVAILABLE";
    if (absent !== (v.available === "no") || (absent && v.inspected === "yes"))
      invalid("available", "Check customer availability and inspection.");
    if (v.inspected === "yes") {
      if (!v.condition || !v.problem || !v.findings)
        invalid("findings", "Enter product condition, problem and findings.");
      if (v.observedSerial && !serial.safeParse(v.observedSerial).success)
        invalid(
          "observedSerial",
          "Enter a valid serial or explain why unavailable.",
        );
    } else if (
      v.observedSerial ||
      v.condition ||
      v.findings ||
      v.repair ||
      v.resolution
    )
      invalid("inspected", "Inspection details require an inspection.");
    if (!v.observedSerial && !v.remarks)
      invalid("remarks", "Explain the unavailable serial or visit attempt.");
    if (
      v.outcome === "RESOLVED_SITE" &&
      (!v.repair || !v.resolution || v.inspected !== "yes")
    )
      invalid("repair", "Enter the inspection, repair and resolution.");
    if (["FOLLOW_UP", "RTP_RECOMMENDED"].includes(v.outcome) && !v.reason)
      invalid("reason", "Explain why another visit or plant repair is needed.");
    if (
      v.outcome === "FOLLOW_UP"
        ? !v.followUp || v.followUp <= v.actualDate
        : !!v.followUp
    )
      invalid(
        "followUp",
        "Only follow-up visits require a date after the attempt.",
      );
  });
export type VisitCommand = z.infer<typeof visitCommand>;
export function verification(
  observed: string | null,
  reported: string | null,
  registered: string | null,
) {
  if (!observed) return "Unavailable";
  const key = serial.parse(observed);
  if (
    (reported && serial.safeParse(reported).data !== key) ||
    (registered && registered !== key)
  )
    return "Mismatch";
  if (registered) return "Matched";
  return reported ? "Reported match" : "Previously unknown";
}
export const pending = [
  "Unavailable",
  "Mismatch",
  "Reported match",
  "Previously unknown",
];
