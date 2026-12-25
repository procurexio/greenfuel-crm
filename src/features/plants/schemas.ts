import { z } from "zod";
export const plantFields = z.object({
  code: z.string().trim().min(1).max(64).toUpperCase(),
  name: z.string().trim().min(1).max(150),
});
export const plantCommand = z.discriminatedUnion("kind", [
  plantFields.extend({ kind: z.literal("create") }),
  plantFields.extend({ kind: z.literal("edit"), id: z.uuid() }),
  z.object({ kind: z.enum(["activate", "deactivate"]), id: z.uuid() }),
]);
