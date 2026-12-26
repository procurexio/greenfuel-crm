import { z } from "zod";
import { directory } from "@/features/admin/schemas";
export const modelFilters = directory.extend({
  sort: z.enum(["code", "name"]).default("code"),
});
const fields = z.object({
  name: z.string().trim().min(1).max(150),
  description: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .transform((v) => v || null),
});
export const modelCommand = z.discriminatedUnion("kind", [
  fields.extend({
    kind: z.literal("create"),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9][A-Z0-9._/-]{0,63}$/),
  }),
  fields.extend({
    kind: z.literal("edit"),
    id: z.uuid(),
    code: z.never().optional(),
  }),
  z.object({ kind: z.enum(["activate", "deactivate"]), id: z.uuid() }),
]);
