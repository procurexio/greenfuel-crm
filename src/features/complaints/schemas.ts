import { assignedStates } from "../field-visits/schemas";
import { z } from "zod";
import { profile } from "../admin/contacts";
import { serial } from "../product-units/schemas";
export const sources = ["Call", "WhatsApp", "Email", "Dealer"] as const;
export const states = [
  "Linked",
  "Pending serial",
  "Pending model",
  "Pending verification",
] as const;
const text = (max: number) => z.string().trim().max(max).default("");
const required = (max: number) => z.string().trim().min(1).max(max);
export const details = z
  .object({
    phone: profile.shape.phone,
    email: profile.shape.email,
    address: required(500),
    city: text(100),
    postalCode: text(20),
    issue: required(160),
    description: required(3000),
    remarks: text(1000),
    invoiceRef: text(128),
    purchaseDate: z.union([z.iso.date(), z.literal("")]).default(""),
  })
  .refine((d) => d.phone || d.email, "Supply phone or email");
export const intake = z
  .object({
    requestId: z.uuid(),
    plantId: z.uuid(),
    source: z.enum(sources),
    complaintDate: z.iso.date(),
    customerId: z.union([z.uuid(), z.literal("new")]),
    name: text(150),
    kind: z.enum(["INDIVIDUAL", "COMPANY"]).optional(),
    confirmed: z.literal("yes").optional(),
    stateId: z.uuid(),
    zoneId: text(36),
    dealerId: text(36),
    previous: text(64),
    mode: z.enum(["existing", "register", "pending"]),
    serial: z.string().max(256).default(""),
    unitId: text(36),
    modelId: text(36),
    reportedModel: z.string().max(180).default(""),
  })
  .superRefine((c, ctx) => {
    function bad(field: string) {
      ctx.addIssue({
        code: "custom",
        path: [field],
        message: "Required or invalid",
      });
    }
    if (c.source === "Dealer" && !c.dealerId) bad("dealerId");
    if (c.mode !== "pending" && !serial.safeParse(c.serial).success)
      bad("serial");
    if (c.mode === "existing" && !c.unitId) bad("unitId");
    if (c.mode === "register" && !c.modelId) bad("modelId");
    if (c.mode === "pending" && !c.modelId && !c.reportedModel.trim())
      bad("reportedModel");
    if (c.customerId === "new" && (!c.kind || !c.name)) bad("name");
  });
export const mutation = z.object({
  id: z.uuid(),
  version: z.coerce.number().int().positive(),
  action: z.enum(["edit", "identify"]),
});
export const filters = z.object({
  portal: z
    .enum(["", "registered", "unassigned", "customer", "product", "catalog"])
    .default(""),
  status: z
    .enum([
      "",
      "ACTIVE",
      "PENDING_CLOSURE",
      "REOPENED",
      "REPEATS",
      "NEW",
      ...assignedStates,
    ])
    .default(""),
  q: text(128),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  plantId: text(36),
  source: z.enum([...sources, ""]).default(""),
  identification: z.enum([...states, ""]).default(""),
  id: z.uuid().optional(),
  new: z.literal("1").optional(),
});
export function initialStatus() {
  return "NEW" as const;
}
export function ageBand(at: Date, now = Date.now()) {
  const days = Math.max(0, Math.floor((now - at.getTime()) / 86400000));
  return {
    days,
    band:
      days <= 2
        ? "Green"
        : days <= 5
          ? "Yellow"
          : days <= 7
            ? "Red"
            : "Critical Red",
  };
}
