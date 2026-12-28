import { z } from "zod";
import { employeeSchema } from "@/features/auth/schemas";
import { directory } from "@/features/admin/schemas";
export const employeeFilters = directory.extend({
  sort: z.enum(["name", "login", "recent"]).default("name"),
  role: z
    .union([
      employeeSchema.shape.role,
      z.literal("APPLICATION_ADMIN"),
      z.literal(""),
    ])
    .default(""),
});
const email = z.preprocess(
  (v) => (v === "" ? undefined : v),
  employeeSchema.shape.email,
);
const id = z.uuid();
export const command = z.discriminatedUnion("kind", [
  employeeSchema.strip().extend({
    kind: z.literal("create"),
    email,
    // People choose their own password from an invitation. The form never asks for one.
    password: employeeSchema.shape.password.optional(),
    repeat: z.string().optional(),
  }),
  employeeSchema
    .pick({ displayName: true, loginKey: true })
    .strip()
    .extend({ id, kind: z.literal("edit"), email }),
  employeeSchema
    .pick({ plantId: true, role: true })
    .strip()
    .extend({ id, kind: z.literal("grant") }),
  z.object({ kind: z.literal("end"), id, membershipId: z.uuid() }),
  z.object({ kind: z.enum(["activate", "deactivate", "revoke"]), id }),
]);
