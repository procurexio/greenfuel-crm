import { repairStages } from "../repairs/schemas";
import { z } from "zod";
import { serial } from "../product-units/schemas";
export const stages = {
  RTP_APPROVED: "Plant repair approved",
  PICKUP_PENDING: "Pickup pending",
  DROP_OFF_PENDING: "Customer drop-off pending",
  PICKED_UP: "Picked up",
  RECEIVED: "Received at plant",
  HANDED_OVER: "With Repair Centre",
  ...repairStages,
};
export const actions = {
  plan: "Schedule",
  failed: "Pickup failed",
  pickup: "Product collected",
  gate: "Received at the gate",
  grn: "GRN entered",
  handover: "Handed to Repair Centre",
};
export const choices = {
  ...stages,
  failed: "Unsuccessful attempts",
  review: "Pending verification",
  grn: "Pending GRN",
  handover: "Ready for handover",
};
const required = z.string().trim().min(1).max(500);
const optional = z.string().trim().max(2000).default("");
const actual = z.iso.datetime({ local: true, precision: -1 });
const observed = z
  .string()
  .max(256)
  .default("")
  .refine((s) => !s || serial.safeParse(s).success);
const base = {
  requestId: z.uuid(),
  version: z.coerce.number().int().positive(),
  remarks: optional,
};
const physical = {
  ...base,
  actual,
  condition: required,
  accessories: optional,
};
const arrival = {
  ...physical,
  person: required,
  serial: observed,
  challan: optional,
};
export const command = z
  .discriminatedUnion("kind", [
    z.object({
      ...base,
      kind: z.literal("plan"),
      mode: z.enum(["pickup", "dropoff"]),
      expected: z.union([z.iso.date(), z.literal("")]).default(""),
      address: required,
      contact: required,
      employeeId: z.union([z.uuid(), z.literal("")]).default(""),
    }),
    z.object({ ...base, kind: z.literal("failed"), actual, reason: required }),
    z.object({ ...arrival, kind: z.literal("pickup"), employeeId: z.uuid() }),
    z.object({
      ...arrival,
      kind: z.literal("gate"),
      damage: optional,
      confirmed: z.literal("yes"),
    }),
    z.object({
      ...base,
      kind: z.literal("grn"),
      reference: required,
      date: z.iso.date(),
    }),
    z.object({
      ...physical,
      kind: z.literal("handover"),
      employeeId: z.uuid(),
    }),
  ])
  .superRefine((c, ctx) => {
    if (c.kind === "plan" && c.mode === "pickup" && !c.expected)
      ctx.addIssue({ code: "custom", message: "Choose the pickup date." });
    if (c.kind === "gate" && !c.serial && !c.remarks)
      ctx.addIssue({
        code: "custom",
        message: "Explain the unavailable serial.",
      });
  });
export type Movement = z.infer<typeof command>;
export function options(
  status: string,
  received: boolean,
  grn: boolean,
  verified: boolean,
): (keyof typeof actions)[] {
  switch (status) {
    case "RTP_APPROVED":
      return ["plan"];
    case "PICKUP_PENDING":
      return ["plan", "failed", "pickup"];
    case "DROP_OFF_PENDING":
      return ["plan", "gate"];
    case "PICKED_UP":
      return ["gate"];
    case "RECEIVED":
      return !received ? [] : !grn ? ["grn"] : verified ? ["handover"] : [];
    default:
      return [];
  }
}
