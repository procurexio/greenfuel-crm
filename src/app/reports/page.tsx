import Link from "next/link";
import { Workspace } from "@/components/layout/workspace";
import { adminToken } from "@/features/admin/server";
import type { Params } from "@/features/admin/schemas";
import { report } from "@/features/reports/service";
import { Controls, Table } from "@/features/reports/components";
import {
  url,
  pageSize,
  reports,
  exportLimit,
  type Report,
} from "@/features/reports/schemas";
import { Chart } from "@/features/dashboards/chart";
const basis: Partial<Record<Report, string>> = {
  closed: "Each close counts once, including a later reclosure.",
  engineers:
    "Assignments use registration dates. Visits use actual service dates.",
  assignments: "Assignment date",
  visits: "Actual visit date",
  rtp: "Request date",
  returns: "Actual event date or recording date for plans",
  repairs: "Actual repair activity date",
  parts: "Actual consumption date · Repair Centre entries only",
  qc: "Actual QC date · Each failure requires rework",
  dispatch: "Actual dispatch date",
  delivery: "Confirmed delivery date",
  escalations: "Escalation activity date",
  monthly: "Each event uses its own month.",
  geography: "Each event uses its own month and original geography.",
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const token = await adminToken("complaints.read");
  const result = await report(token, await searchParams).catch(() => null);
  if (!result)
    return (
      <Workspace page="Reports">
        <p role="alert">
          Report unavailable. Check dates and plant access.{" "}
          <Link className="underline" href="/reports">
            Clear filters
          </Link>
        </p>
      </Workspace>
    );
  const { f, period, plants, rows, total, summary } = result;
  const title = reports[f.report];
  return (
    <Workspace page="Reports">
      <section className="min-w-0 rounded-2xl border bg-white p-5">
        <Controls f={f} plants={plants} />
      </section>
      <section className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-xl font-semibold">{title}</h2>
          {total > exportLimit ? (
            <p role="alert">Narrow filters to {exportLimit} rows for Excel.</p>
          ) : (
            total > 0 && (
              <a className="primary" href={url(f, {}, "/reports/export")}>
                Download Excel
              </a>
            )
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          {period.from ? period.from + " – " + period.to : "All dates"} ·
          Asia/Kolkata ·{" "}
          {basis[f.report] ?? "Registered in period · Current state and SLA"}
        </p>
        <div className="flex flex-wrap gap-3">
          {Object.entries(summary).map(([k, v]) => (
            <span className="rounded-lg border bg-white px-4 py-2" key={k}>
              {k} <strong>{String(v)}</strong>
            </span>
          ))}
        </div>
        {f.report === "monthly" && (
          <Chart data={rows.slice().reverse()} trend />
        )}
        <Table data={rows} title={title} />
        <div className="flex items-center gap-4">
          {f.page > 1 && (
            <Link className="secondary" href={url(f, { page: f.page - 1 })}>
              Previous
            </Link>
          )}
          Page {f.page}
          {f.page * pageSize < total && (
            <Link className="secondary" href={url(f, { page: f.page + 1 })}>
              Next
            </Link>
          )}
        </div>
      </section>
    </Workspace>
  );
}
