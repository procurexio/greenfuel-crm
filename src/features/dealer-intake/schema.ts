import { z } from "zod";
const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((v) => !v.includes("\0"));
const required = (max: number) => text(max).min(1);
const mobile = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{7,32}$/)
  .refine((v) => /^\d{7,15}$/.test(v.replace(/\D/g, "")));
export const submission = z.strictObject({
  requestId: z.uuidv4(),
  credential: z.union([
    z.string().regex(/^qr:[\w-]{43}$/),
    z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9][A-Z0-9_-]{0,63}$/),
  ]),
  website: z.literal(""),
  name: required(150),
  phone: mobile,
  alternate: z.union([mobile, z.literal("")]),
  email: z.union([z.email().max(254), z.literal("")]),
  address: required(500),
  city: required(100),
  state: required(100),
  postalCode: z.string().regex(/^\d{6}$/),
  model: text(180),
  serial: text(128),
  purchaseDate: z.union([z.iso.date(), z.literal("")]),
  invoiceRef: text(128),
  description: required(3000),
  remarks: text(1000),
});
