import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Empty } from "@/components/ui/panel";
import { Pager } from "@/components/ui/list";
import { stamp } from "@/lib/time";
import { Age } from "../complaints/age";
import { sources } from "../complaints/schemas";
import { labels } from "../field-visits/schemas";
import { bands, thresholds } from "./clock";
import { teams } from "./stage";
import { monitor, statuses } from "./repository";
const path = "/complaints/pending";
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
    return path + "?" + new URLSearchParams({ ...f, page: String(page), band });
  }
  const extra = [
    f.plantId,
    f.team,
    f.engineer,
    f.state,
    f.zone,
    f.source,
    f.escalated,
    f.sort === "urgent" ? "" : f.sort,
  ].filter(Boolean).length;
  return (
    <>
      <p className="text-muted-foreground">
        Every open case, oldest first.{" "}
        {global && "You can view these, not change them."}
      </p>
      <nav
        aria-label="Age of open cases"
        className="grid grid-cols-2 gap-3 lg:grid-cols-5"
      >
        {(["", ...bands] as const).map((key) => (
          <Link
            key={key}
            href={link(1, key)}
            aria-current={f.band === key ? "true" : undefined}
            className="grid gap-1 rounded-2xl border bg-card p-4 hover:border-primary aria-[current=true]:border-primary aria-[current=true]:ring-1 aria-[current=true]:ring-primary"
          >
            <strong className="text-3xl font-semibold tabular-nums">
              {key ? counts[key] : total}
            </strong>
            <span
              className={
                "justify-self-start rounded-md px-2 py-1 text-xs font-semibold " +
                (key ? thresholds[key].style : "bg-muted")
              }
            >
              {key ? thresholds[key].label : "All open"}
            </span>
          </Link>
        ))}
      </nav>
      <form
        action={path}
        className="grid gap-3 sm:grid-cols-[1fr_15rem_auto] sm:items-end"
      >
        <input type="hidden" name="band" value={f.band} />
        <label>
          Search
          <input
            type="search"
            name="q"
            defaultValue={f.q}
            placeholder="Customer, reference, model or serial"
          />
        </label>
        <label>
          Stage
          <select name="status" defaultValue={f.status}>
            <option value="">All open stages</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {labels[s]}
              </option>
            ))}
          </select>
        </label>
        <button className="secondary">Search</button>
        <details open={extra > 0} className="sm:col-span-3">
          <summary className="inline-flex min-h-11 items-center text-sm font-semibold text-primary">
            More filters{extra ? " (" + extra + ")" : ""}
          </summary>
          <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label>
              Plant
              <select name="plantId" defaultValue={f.plantId}>
                <option value="">All plants</option>
                {plants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Waiting for
              <select name="team" defaultValue={f.team}>
                <option value="">Anyone</option>
                {Object.keys(teams).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              Engineer
              <input
                name="engineer"
                defaultValue={f.engineer}
                placeholder="Name"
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
              State
              <input
                name="state"
                defaultValue={f.state}
                placeholder="Exact name"
              />
            </label>
            <label>
              Zone
              <input
                name="zone"
                defaultValue={f.zone}
                placeholder="Exact name"
              />
            </label>
            <label>
              Escalation
              <select name="escalated" defaultValue={f.escalated}>
                <option value="">All cases</option>
                <option value="open">Escalated now</option>
              </select>
            </label>
            <label>
              Order
              <select name="sort" defaultValue={f.sort}>
                <option value="urgent">Oldest first</option>
                <option value="newest">Newest first</option>
              </select>
            </label>
          </div>
          <Link
            className="mt-3 inline-block text-sm font-semibold text-primary underline"
            href={path}
          >
            Clear all filters
          </Link>
        </details>
      </form>
      {rows.length ? (
        <ul className="min-w-0 divide-y rounded-2xl border bg-card">
          {rows.map((c) => (
            <li key={c.id}>
              <Link
                href={"/complaints?id=" + c.id}
                className="grid min-w-0 gap-3 p-4 wrap-anywhere hover:bg-muted sm:grid-cols-[1.3fr_1.1fr_11.5rem] sm:items-center sm:gap-5 sm:px-5"
              >
                <div className="min-w-0">
                  <strong className="text-base">{c.customerName}</strong>
                  <p className="text-sm text-muted-foreground">
                    {c.model?.name || c.reportedModel || "Product not known"} ·{" "}
                    {c.plant.name}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {c.reference} ·{" "}
                    {c.assignments[0]?.engineer.displayName ?? "Not assigned"}
                  </p>
                </div>
                <div className="min-w-0 text-sm">
                  <p className="font-medium">{c.stage.title}</p>
                  <p className="text-muted-foreground">
                    With {c.stage.team}
                    {c.stage.days !== null &&
                      ", " +
                        (c.stage.days === 1
                          ? "1 day"
                          : c.stage.days + " days") +
                        " in this stage"}
                  </p>
                  <p className="text-muted-foreground">
                    Last update {stamp(c.last)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  {c.open && <Badge tone="bad">Escalated</Badge>}
                  <Age at={c.registeredAt} now={now} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="No open cases here">Nothing matches these filters.</Empty>
      )}
      <Pager page={f.page} more={more} link={(page) => link(page)} />
    </>
  );
}
