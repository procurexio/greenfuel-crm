import { z } from "zod";
import { directory } from "@/features/admin/schemas";
const stripSpaces = (s: string) => s.replace(/^ +| +$/g, "");
export const serial = z
  .string()
  .transform(stripSpaces)
  .pipe(
    z
      .string()
      .min(1)
      .max(128)
      .regex(/^[ -~]+$/),
  );
export const unitFilters = directory.extend({
  q: z.string().transform(stripSpaces).pipe(z.string().max(128)).default(""),
  sort: z.enum(["serial", "model"]).default("serial"),
});
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((s) => s || null);
const fields = {
  invoiceRef: optional(128),
  remarks: optional(1000),
  purchaseDate: z
    .union([z.iso.date(), z.literal("")])
    .optional()
    .transform((s) => (s ? new Date(s) : null)),
};
export const unitCommand = z.discriminatedUnion("kind", [
  z.strictObject({
    ...fields,
    kind: z.literal("register"),
    serialDisplay: z.string(),
    modelId: z.uuid(),
    plantId: z.uuid(),
    customerCode: optional(64),
    dealerCode: optional(64),
  }),
  z.strictObject({ ...fields, kind: z.literal("edit"), id: z.uuid() }),
]);
