import { z } from "zod";
export const repairStages = {
  DIAGNOSIS: "Under diagnosis",
  REPAIR: "Under repair",
  WAITING_PARTS: "Waiting for spare parts",
  QC_PENDING: "Repair completed · QC pending",
  REWORK: "QC failed · Rework required",
  QC_PASSED: "QC passed",
  DELIVERED: "Delivered",
  CLOSED: "Closed",
  DISPATCHED: "Dispatched · Pending delivery",
  READY_DISPATCH: "Ready for dispatch",
  REPAIR_REVIEW: "Administrative review required",
};
export const incomingStages = {
  HANDED_OVER: "Incoming products",
  ...repairStages,
};
export const names = {
  inspect: "Start diagnosis",
  diagnose: "Record diagnosis",
  start: "Start repair or rework",
  work: "Record work",
  wait: "Wait for parts",
  resume: "Resume repair",
  part: "Record part used",
  complete: "Complete repair",
  pass: "Pass QC",
  fail: "Fail QC",
  ready: "Mark ready for dispatch",
  review: "Flag for administrative review",
};
export type Action = keyof typeof names;
const routes: Record<
  string,
  Partial<Record<Action, keyof typeof repairStages>>
> = {
  HANDED_OVER: { inspect: "DIAGNOSIS" },
  DIAGNOSIS: { diagnose: "REPAIR", review: "REPAIR_REVIEW" },
  REPAIR: {
    start: "REPAIR",
    work: "REPAIR",
    wait: "WAITING_PARTS",
    part: "REPAIR",
    complete: "QC_PENDING",
    review: "REPAIR_REVIEW",
  },
  WAITING_PARTS: { resume: "REPAIR", review: "REPAIR_REVIEW" },
  QC_PENDING: { pass: "QC_PASSED", fail: "REWORK", review: "REPAIR_REVIEW" },
  REWORK: { start: "REPAIR", review: "REPAIR_REVIEW" },
  QC_PASSED: {
    start: "REPAIR",
    ready: "READY_DISPATCH",
    review: "REPAIR_REVIEW",
  },
};
export function transitions(status: string, started: boolean) {
  const next = { ...routes[status] };
  if (status === "REPAIR") {
    if (started) delete next.start;
    else return { start: next.start, review: next.review } as typeof next;
  }
  return next;
}
const text = z.string().trim().min(1).max(2000);
const optional = z.string().trim().max(2000).default("");
const base = {
  requestId: z.uuid(),
  version: z.coerce.number().int().positive(),
  actual: z.iso.date(),
  performerId: z.uuid(),
  remarks: optional,
};
const parts = {
  part: text,
  quantity: z
    .string()
    .trim()
    .regex(/^\d{1,14}(?:\.\d{1,4})?$/)
    .refine((v) => Number(v) > 0),
  reason: text,
  unit: optional,
  code: optional,
};
const work = {
  work: text,
  components: optional,
  changes: optional,
  observations: optional,
};
const qc = { observations: text, checks: text, result: text };
export const command = z.discriminatedUnion("kind", [
  z.object({ ...base, kind: z.literal("inspect") }),
  z.object({
    ...base,
    kind: z.literal("diagnose"),
    condition: text,
    fault: text,
    cause: text,
    findings: text,
    recommendation: text,
    requiredParts: optional,
  }),
  z.object({ ...base, kind: z.literal("start") }),
  z.object({ ...base, kind: z.literal("work"), ...work }),
  z.object({
    ...base,
    kind: z.literal("wait"),
    ...parts,
    expected: z.union([z.iso.date(), z.literal("")]).default(""),
  }),
  z.object({ ...base, kind: z.literal("resume") }),
  z.object({ ...base, kind: z.literal("part"), ...parts, removed: optional }),
  z.object({
    ...base,
    kind: z.literal("complete"),
    ...work,
    result: text,
    usage: z.enum(["recorded", "none"]),
    remarks: text,
  }),
  z.object({ ...base, kind: z.literal("pass"), ...qc }),
  z.object({ ...base, kind: z.literal("fail"), ...qc, reason: text }),
  z.object({ ...base, kind: z.literal("ready"), remarks: text }),
  z.object({
    ...base,
    kind: z.literal("review"),
    findings: text,
    reason: text,
  }),
]);
export type RepairCommand = z.infer<typeof command>;
