import { z } from "zod";
import { profile, statusChange } from "../admin/contacts";
export const dealerCommand = z.union([
  statusChange,
  profile.extend({
    plantId: z.uuid(),
    confirmed: z.literal("yes").optional(),
    contact: z
      .string()
      .trim()
      .max(150)
      .optional()
      .transform((v) => v || null),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9][A-Z0-9_-]{0,63}$/),
  }),
]);
