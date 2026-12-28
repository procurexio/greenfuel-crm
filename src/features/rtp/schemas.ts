import { z } from "zod";
export const statuses = ["PENDING", "APPROVED", "REJECTED"] as const;
export const names: Record<string, string> = {
  PENDING: "Waiting for approval",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};
const identity = {
  id: z.uuid(),
  version: z.coerce.number().int().positive(),
  assignmentId: z.uuid(),
};
const note = z.string().trim().max(2000).default("");
export const command = z
  .discriminatedUnion("action", [
    z.object({
      ...identity,
      action: z.literal("submit"),
      visitId: z.uuid(),
      reason: z.string().trim().min(1).max(2000),
      remarks: note,
    }),
    z.object({
      ...identity,
      action: z.enum(["approve", "reject"]),
      requestId: z.uuid(),
      reviewed: z.literal("yes"),
      notes: note,
    }),
  ])
  .refine(
    (v) => v.action !== "reject" || !!v.notes,
    "A rejection reason is required.",
  );
export const filters = z.object({
  id: z.uuid().optional(),
  status: z.enum([...statuses, ""]).default("PENDING"),
  q: z.string().trim().max(128).default(""),
  page: z.coerce.number().int().positive().max(100000).default(1),
});
