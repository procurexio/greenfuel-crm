import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Age } from "../complaints/age";
import { Badge, History } from "./history";
import { Decision } from "./decision";
import { names, statuses } from "./schemas";
import type { approvals } from "./repository";
const path = "/complaints/rtp";
export function Approvals({
  record: r,
  past,
  f,
  canDecide,
  counts,
  more,
  rows,
  review,
}: Awaited<ReturnType<typeof approvals>>) {
  if (f.id && !r) notFound();
  if (r) {
    const c = r.complaint,
      v = r.visit,
      a = c.assignments[0];
    const context = a && {
      id: c.id,
      assignmentId: a.id,
      version: c.version,
      requestId: r.id,
    };
    return (
      <>
        <Link className="text-primary" href={path}>
          ← RTP Approvals
        </Link>
        <Card className="min-w-0 px-5 wrap-anywhere">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              className="text-lg font-semibold text-primary"
              href={"/complaints?id=" + c.id}
            >
              {c.reference}
            </Link>
            <Badge status={r.status} />
            <Age
              at={c.registeredAt}
              closed={c.closures[0]?.reopened ? undefined : c.closures[0]}
            />
          </div>
          <p>
            {c.plant.name} · {c.customerName} · Assigned to{" "}
            {a?.engineer.displayName ?? "Nobody"}
          </p>
          {review && (
            <p className="rounded-lg bg-amber-50 p-3 text-amber-950">
              Pending verification · Check identity and discrepancies at
              receipt. Approval does not verify the serial.
            </p>
          )}
          <dl className="grid gap-4 sm:grid-cols-2">
            {Object.entries({
              "Request ID": r.id,
              "Requested by": r.requester.displayName,
              "Requested at": r.requestedAt.toISOString(),
              Product: c.model?.name ?? c.reportedModel,
              "Reported model": c.reportedModel,
              "Reported serial": c.reportedSerial,
              "Registered serial":
                c.unit?.plantId === c.plantId ? c.unit.serialCanonical : null,
              "Observed serial": v.observedSerial,
              Identification: c.identification,
              Verification: v.verification,
              "Visit date": v.actualDate?.toISOString().slice(0, 10),
              "Visiting engineer": v.assignment.engineer.displayName,
              Inspection: v.inspected ? "Performed" : "Not performed",
              Condition: v.condition,
              Problem: v.problem,
              Findings: v.findings,
              "Work performed": v.repair,
              Result: v.resolution,
              "Visit remarks": v.remarks,
              "Visit recommendation": v.reason,
              "RTP reason": r.reason,
              Remarks: r.remarks,
            }).map(([key, value]) => (
              <div key={key}>
                <dt className="text-sm text-muted-foreground">{key}</dt>
                <dd className="whitespace-pre-wrap">{value || "—"}</dd>
              </div>
            ))}
          </dl>
          {v.verification === "Mismatch" && (
            <strong className="text-red-800">
              Serial mismatch · Review the original observations.
            </strong>
          )}
          {canDecide &&
            context &&
            c.status === "RTP_PENDING" &&
            r.status === "PENDING" && (
              <div className="flex flex-wrap gap-3">
                <Decision context={context} />
                <Decision context={context} reject />
              </div>
            )}
          <History requests={past} admin />
        </Card>
      </>
    );
  }
  const link = (status: string, page = 1) =>
    path + "?" + new URLSearchParams({ q: f.q, status, page: String(page) });
  return (
    <Card className="min-w-0 px-5">
      <nav className="flex flex-wrap gap-2" aria-label="RTP status">
        {["", ...statuses].map((s) => (
          <Link
            key={s}
            className={s === f.status ? "primary" : "secondary"}
            href={link(s)}
          >
            {names[s] ?? "All"} ·{" "}
            {counts
              .filter((c) => !s || c.status === s)
              .reduce((n, c) => n + c._count, 0)}
          </Link>
        ))}
      </nav>
      <form className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="status" value={f.status} />
        <label className="grow">
          Search requests
          <input
            name="q"
            defaultValue={f.q}
            placeholder="Reference, customer, model or serial"
          />
        </label>
        <button className="secondary">Search</button>
      </form>
      {!rows.length && <p>No requests in this view.</p>}
      {rows.map((r) => (
        <article
          key={r.id}
          className="grid gap-3 border-t pt-4 wrap-anywhere sm:grid-cols-2"
        >
          <div>
            <strong>{r.complaint.reference}</strong>
            <p>
              {r.complaint.customerName} · {r.complaint.plant.name}
            </p>
            <p>
              {r.complaint.reportedModel} ·{" "}
              {r.complaint.reportedSerial || "Serial unknown"}
            </p>
            <p>
              Assigned to {r.complaint.assignments[0]?.engineer.displayName}
            </p>
            <p className="line-clamp-2">{r.reason}</p>
          </div>
          <div className="space-y-2">
            <Badge status={r.status} />
            <p>
              {r.requestedAt.toISOString()} ·{" "}
              <Age
                at={r.complaint.registeredAt}
                closed={
                  r.complaint.closures[0]?.reopened
                    ? undefined
                    : r.complaint.closures[0]
                }
              />
            </p>
            <Link className="secondary" href={path + "?id=" + r.id}>
              View request
            </Link>
          </div>
        </article>
      ))}
      <div className="flex items-center gap-3">
        {f.page > 1 && <Link href={link(f.status, f.page - 1)}>Previous</Link>}
        Page {f.page}
        {more && <Link href={link(f.status, f.page + 1)}>Next</Link>}
      </div>
    </Card>
  );
}
