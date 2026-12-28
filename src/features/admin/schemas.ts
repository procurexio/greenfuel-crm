import { z } from "zod";
export const directory = z.object({
  q: z.string().trim().max(100).default(""),
  status: z.enum(["all", "active", "inactive"]).default("all"),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  // Page of the activity below one record.
  log: z.coerce.number().int().min(1).max(10000).default(1),
  id: z.uuid().optional(),
  new: z.literal("1").optional(),
});
export const size = 10;
export type Params = Record<string, string | string[] | undefined>;
export class RuleError extends Error {}
