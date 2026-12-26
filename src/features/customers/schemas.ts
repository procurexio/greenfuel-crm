import { z } from "zod";
import { profile, statusChange } from "../admin/contacts";
export const customerCommand = z.union([
  statusChange,
  profile.extend({
    kind: z.enum(["INDIVIDUAL", "COMPANY"]),
    plants: z.array(z.uuid()).refine((ids) => new Set(ids).size === ids.length),
    confirmed: z.literal("yes").optional(),
  }),
]);
