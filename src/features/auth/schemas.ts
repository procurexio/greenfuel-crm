import { address } from "../notifications/schemas.ts";
import { z } from "zod";
const loginKey = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9._@-]{0,127}$/);
export const loginSchema = z.strictObject({
  loginKey,
  password: z.string().min(1).max(256),
});
export const employeeSchema = loginSchema.extend({
  email: address.optional(),
  displayName: z.string().trim().min(1).max(150),
  password: z
    .string()
    .min(15)
    .max(256)
    .refine((value) => value.trim().length > 0),
  role: z.enum(["PLANT_ADMIN", "FIELD_ENGINEER", "PLANT_TEAM", "BRC"]),
  plantId: z.uuid(),
});
