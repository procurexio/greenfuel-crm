import { z } from "zod";
const reason = z.string().trim().min(1, "Give a reason.").max(2000);
const base = {
  id: z.uuid(),
  version: z.coerce.number().int().positive(),
  reason,
};
export const decision = z.discriminatedUnion("action", [
  z.object({ ...base, action: z.literal("confirm") }),
  z.object({
    ...base,
    action: z.literal("link"),
    mode: z.enum(["existing", "register"]),
    serial: z.string().max(256),
    modelId: z.union([z.uuid(), z.literal("")]).default(""),
  }),
  z.object({ ...base, action: z.literal("repair") }),
  z.object({ ...base, action: z.literal("return") }),
  z.object({ ...base, action: z.literal("again") }),
]);
export const actions: string[] = [
  "confirm",
  "link",
  "repair",
  "return",
  "again",
];
export const problem = z.object({ ...base });
export const names: Record<string, string> = {
  "serial.confirm": "Serial number confirmed",
  "serial.link": "Product linked",
  "review.repair": "Sent back to repair",
  "review.return": "Return to customer without repair",
  "visit.again": "Another visit requested",
  "delivery.problem": "Delivery problem reported",
};
export const settlements = [
  "Replacement supplied",
  "Scrapped with customer consent",
  "Credit or refund given",
  "Lost in transit",
] as const;
export const cancellations = [
  "Duplicate complaint",
  "Customer withdrew the request",
  "Not a GreenFuel product",
  "Registered by mistake",
  "Customer cannot be reached",
] as const;
