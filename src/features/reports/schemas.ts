import { z } from "zod";
import { bands } from "../sla/clock";
import { labels } from "../field-visits/schemas";
import { sources } from "../complaints/schemas";
export const reports = {
  lifecycle: "Complaint lifecycle",
  monthly: "Monthly activity",
  closed: "Closure events",
  pending: "Pending complaints",
  sla: "SLA summary",
  plants: "Plants",
  states: "States",
  zones: "Zones",
  geography: "Monthly geography",
  engineers: "Engineer workload",
  assignments: "Assignment history",
  visits: "Field visits",
  rtp: "Plant repair requests",
  returns: "Collection and receipt",
  repairs: "Repair history",
  parts: "Parts used by plant and model",
  waiting: "Waiting for parts",
  qc: "Quality control",
  dispatch: "Dispatches",
  delivery: "Deliveries",
  repeat: "Repeat complaints",
  escalations: "Escalations",
};
export type Report = keyof typeof reports;
export const periods = {
  all: "All dates",
  month: "This month",
  previous: "Previous month",
  year: "This year",
  custom: "Custom dates",
};
const text = z.string().trim().max(150).default("");
const date = z.union([z.iso.date().min(10), z.literal("")]).default("");
export const filters = z
  .object({
    report: z.enum(Object.keys(reports) as Report[]).default("lifecycle"),
    period: z
      .enum(Object.keys(periods) as (keyof typeof periods)[])
      .default("all"),
    from: date,
    to: date,
    plantId: z.union([z.uuid(), z.literal("")]).default(""),
    q: text,
    zone: text,
    state: text,
    status: z.enum(["", ...Object.keys(labels)]).default(""),
    band: z.enum(["", ...bands]).default(""),
    source: z.enum(["", ...sources]).default(""),
    page: z.coerce.number().int().positive().max(1000000).default(1),
  })
  .strict()
  .refine(
    (f) =>
      f.period !== "custom" ||
      (f.from >= "1900-01-01" && f.to >= f.from && f.to <= "9999-12-31"),
  );
export type Filters = z.infer<typeof filters>;
export const pageSize = 25,
  exportLimit = 2000;
export const timezone = "Asia/Kolkata";
export function bounds(f: Filters, now: Date) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const [year, month] = today.split("-").map(Number);
  const boundary = (m: number, d = 1) =>
    new Date(Date.UTC(year, m - 1, d)).toISOString().slice(0, 10);
  switch (f.period) {
    case "all":
      return { from: "", to: "" };
    case "custom":
      return { from: f.from, to: f.to };
    case "year":
      return { from: boundary(1), to: boundary(13, 0) };
    case "previous":
      return { from: boundary(month - 1), to: boundary(month, 0) };
    case "month":
      return { from: boundary(month), to: boundary(month + 1, 0) };
  }
}
export type Row = Record<string, string | number | Date | null>;
export function url(
  f: Filters,
  change: Partial<Filters> = {},
  path = "/reports",
) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...f, page: 1, ...change }))
    if (v) params.set(k, String(v));
  return path + "?" + params;
}
export const dateColumns = new Set([
  "Visit",
  "Last visit",
  "Follow up",
  "Last completion",
  "Delivered",
  "Completed",
  "Activity date",
  "QC date",
  "Date",
]);
