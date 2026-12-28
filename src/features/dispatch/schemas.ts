import { z } from "zod";
import { serial } from "../product-units/schemas";
const required = z.string().trim().min(1).max(500);
const identifier = required.max(128).regex(/^[^\p{Cc}]+$/u);
const optional = z.string().trim().max(1000).default("");
const base = {
  requestId: z.uuid(),
  version: z.coerce.number().int().positive(),
  remarks: optional,
};
export const destination = z.object({
  recipient: required,
  address: required,
  city: required.max(100),
  state: required,
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d ().-]+$/)
    .refine((v) => /^\d{7,15}$/.test(v.replace(/\D/g, ""))),
});
export function source(
  customerName: string,
  details: unknown,
  original: unknown,
) {
  const d = details as Record<string, string>;
  return {
    recipient: customerName,
    address: d.address,
    city: d.city || "",
    state: (original as Record<string, string>).state,
    postalCode: d.postalCode || "",
    phone: d.phone || "",
  };
}
export function matches(
  saved: z.infer<typeof destination>,
  current: ReturnType<typeof source>,
) {
  return (Object.keys(current) as (keyof typeof current)[]).every(
    (k) => !current[k] || current[k] === saved[k],
  );
}
export const courier = z.object({
  courier: identifier,
  tracking: identifier,
  booking: optional,
  contact: optional,
  url: z
    .union([
      z.literal(""),
      z
        .url({ protocol: /^https?$/ })
        .max(1000)
        .refine((v) => {
          const u = new URL(v);
          return !u.username && !u.password;
        }),
    ])
    .default(""),
});
export const shipping = z.discriminatedUnion("kind", [
  z.object({
    ...base,
    kind: z.literal("dc"),
    number: identifier,
    issued: z.iso.date(),
    reason: required,
    ...destination.shape,
    verified: z.literal("yes"),
  }),
  z.object({
    ...base,
    kind: z.literal("prepare"),
    proposed: z.iso.date(),
    packaging: required,
    accessories: optional,
    ...courier.shape,
    expected: z.union([z.iso.date(), z.literal("")]).default(""),
  }),
  z.object({
    ...base,
    kind: z.literal("dispatch"),
    serial,
    actual: z.iso
      .datetime({ local: true, precision: -1 })
      .refine((v) => v.length === 16),
    confirmed: z.literal("yes"),
  }),
]);
export function latestPass(
  events: readonly { kind: string; id: string; completionId: string | null }[],
) {
  const [ready, pass, completed] = events;
  return (
    ready?.kind === "ready" &&
    pass?.kind === "pass" &&
    completed?.kind === "complete" &&
    pass.completionId === completed.id
  );
}
// Dispatch needs a passed quality check, or a recorded decision to return the product unrepaired.
export function clearance<
  T extends {
    kind: string;
    id: string;
    completionId: string | null;
    actual: Date;
  },
>(events: readonly T[], decisions: readonly { kind: string }[]) {
  const [last] = events;
  if (!last) return null;
  if (latestPass(events)) return { ready: last.actual, qcId: events[1].id };
  return last.kind === "review" &&
    decisions.filter((d) => d.kind.startsWith("review.")).at(-1)?.kind ===
      "review.return"
    ? { ready: last.actual, qcId: null }
    : null;
}
export const queues = {
  pendingDC: "Pending Delivery Challan",
  registered: "Delivery Challans · Awaiting preparation",
  prepared: "Prepared dispatches",
};
