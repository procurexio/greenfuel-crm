import { z } from "zod";
import { directory } from "./schemas";
export const contactFilter = directory.extend({
  sort: z.enum(["name", "code"]).default("name"),
});
export const statusChange = z.object({
  action: z.enum(["activate", "deactivate"]),
  id: z.uuid(),
});
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || null);
export const profile = z.object({
  action: z.literal("save"),
  id: z.uuid().optional(),
  name: z.string().trim().min(1).max(150),
  phone: optional(32).pipe(
    z
      .string()
      .regex(/^[+()0-9 .-]*[0-9][+()0-9 .-]*$/)
      .nullable(),
  ),
  email: optional(254).pipe(z.email().toLowerCase().nullable()),
  address: optional(500),
  city: optional(100),
  postalCode: optional(20),
  stateId: optional(36).pipe(z.uuid().nullable()),
});
