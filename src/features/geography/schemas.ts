import { z } from "zod";
export const geography = z.enum(["zone", "state"]);
export type Geography = z.infer<typeof geography>;
const name = z.string().trim().min(1).max(150);
export const geographicCommand = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("create"),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9][A-Z0-9_-]{0,63}$/),
    name,
  }),
  z.strictObject({ kind: z.literal("edit"), id: z.uuid(), name }),
  z.strictObject({ kind: z.enum(["activate", "deactivate"]), id: z.uuid() }),
]);
