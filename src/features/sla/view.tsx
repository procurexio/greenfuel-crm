import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Age } from "../complaints/age";
import { sources } from "../complaints/schemas";
import { labels } from "../field-visits/schemas";
import { bands, thresholds } from "./clock";
import { teams } from "./stage";
import { monitor, statuses } from "./repository";
const path = "/complaints/pending";
const date = (at: Date) =>
  at.toISOString().slice(0, 16).replace("T", " ") + " UTC";
export function Pending({
  f,
  plants,
  global,
  counts,
  total,
  now,
  rows,
  more,
}: Awaited<ReturnType<typeof monitor>>) {
  function link(page: number, band = f.band) {
    const params = new URLSearchParams({ ...f, page: String(page), band });
    return path + "?" + params;
  }
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold">Pending complaints</h2>
        <p className="text-sm text-muted-foreground">
          {global ? "All plants · Read only" : "Your plants"} · Open cases
          matching the filters · {date(new Date(now))}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {(["", ...bands] as const).map((key) => (
          <Link
            key={key}
            href={link(1, key)}
            aria-current={f.band === key ? "true" : undefined}
            className={
              "rounded-xl border p-4 hover:underline aria-current:ring-2 aria-current:ring-primary " +
              (key ? thresholds[key].style : "bg-card")
            }
          >
            <span className="text-sm">
              {key ? thresholds[key].label : "Total open"}
            </span>
            <strong className="block text-2xl tabular-nums">
              {key ? counts[key] : total}
            </strong>
          </Link>
        ))}
      </div>
      <Card className="px-5">
        <form className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label>
            Search
            <input
              name="q"
              defaultValue={f.q}
              placeholder="Reference, customer, model or serial"
            />
          </label>
          <label>
            Plant
            <select name="plantId" defaultValue={f.plantId}>
              <option value="">All accessible plants</option>
              {plants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select name="status" defaultValue={f.status}>
              <option value="">All open stages</option>
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {labels[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            SLA
            <select name="band" defaultValue={f.band}>
              <option value="">All classifications</option>
              {bands.map((b) => (
                <option key={b} value={b}>
                  {thresholds[b].label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Responsible role
            <select name="team" defaultValue={f.team}>
              <option value="">All roles</option>
              {Object.keys(teams).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Assigned engineer
            <input
              name="engineer"
              defaultValue={f.engineer}
              placeholder="Name"
            />
          </label>
          <label>
            State
            <input
              name="state"
              defaultValue={f.state}
              placeholder="Exact registered name"
            />
          </label>
          <label>
            Zone
            <input
              name="zone"
              defaultValue={f.zone}
              placeholder="Exact registered name"
            />
          </label>
          <label>
            Source
            <select name="source" defaultValue={f.source}>
              <option value="">All sources</option>
              {sources.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Escalations
            <select name="escalated" defaultValue={f.escalated}>
              <option value="">All cases</option>
              <option value="open">Open escalation</option>
            </select>
          </label>
          <label>
            Sort by
            <select name="sort" defaultValue={f.sort}>
              <option value="urgent">Most urgent · oldest first</option>
              <option value="newest">Newest first</option>
            </select>
          </label>
          <div className="flex items-end gap-3">
            <button className="primary">Apply</button>
            <Link className="secondary" href={path}>
              Clear
            </Link>
          </div>
        </form>
      </Card>
      <div className="divide-y rounded-xl border bg-card">
        {rows.map((c) => (
          <article
            key={c.id}
            className="grid gap-4 p-5 text-sm wrap-anywhere sm:grid-cols-2 xl:grid-cols-4"
          >
            <div>
              <Link
                className="font-semibold text-primary underline"
                href={"/complaints?id=" + c.id}
              >
                {c.reference}
              </Link>
              <p>{c.customerName}</p>
              <p>
                {c.model?.name || c.reportedModel} ·{" "}
                {c.unit?.serialCanonical ||
                  c.reportedSerial ||
                  "Serial pending"}
              </p>
              <p>
                {c.plant.name} · {c.source}
              </p>
            </div>
            <div>
              <strong>{c.stage.title}</strong>
              <p>
                {labels[c.status]}
                {c.stage.days !== null
                  ? " · " + c.stage.days + "d in stage"
                  : ""}
              </p>
              <p>With {c.stage.team}</p>
              <p>
                Engineer ·{" "}
                {c.assignments[0]?.engineer.displayName ?? "Unassigned"}
              </p>
            </div>
            <div>
              <Age at={c.registeredAt} now={now} />
              <p className="mt-2">Registered {date(c.registeredAt)}</p>
              <p>Updated {date(c.last)}</p>
            </div>
            <div className="flex flex-col items-start gap-2">
              {c.open && (
                <strong className="text-red-900">Open escalation</strong>
              )}
              <Link
                className="text-primary underline"
                href={"/complaints?id=" + c.id}
              >
                {global
                  ? "View history"
                  : c.open
                    ? "Follow up"
                    : c.status === "NEW"
                      ? c.unitId && c.customerId
                        ? "Review assignment"
                        : "Review verification"
                      : ["RESOLVED_SITE", "DELIVERED"].includes(c.status)
                        ? "Review closure"
                        : "Review case"}
              </Link>
              {c.requests[0] && (
                <Link
                  className="text-primary underline"
                  href={
                    (c.status === "RTP_PENDING"
                      ? "/complaints/rtp?id="
                      : "/returns?id=") + c.requests[0].id
                  }
                >
                  {c.status === "RTP_PENDING" ? "Review RTP" : "Return history"}
                </Link>
              )}
            </div>
          </article>
        ))}
        {!rows.length && (
          <p className="p-5">No matching complaints on this page.</p>
        )}
      </div>
      <div className="flex items-center gap-4">
        {f.page > 1 && (
          <Link className="secondary" href={link(f.page - 1)}>
            Previous
          </Link>
        )}
        Page {f.page}
        {more && (
          <Link className="secondary" href={link(f.page + 1)}>
            Next
          </Link>
        )}
      </div>
    </div>
  );
}
