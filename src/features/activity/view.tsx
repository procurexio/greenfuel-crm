import Link from "next/link";
import { Pager } from "@/components/ui/list";
import { Empty } from "@/components/ui/panel";
import { stamp } from "@/lib/time";
import { areas, describe } from "./schemas";
import type { Activity } from "./service";
// What the change was about, with a link where the reader may open it.
function About({
  row: r,
  plain,
}: {
  row: Activity["rows"][number];
  // A developer cannot open cases or employees.
  plain: boolean;
}) {
  if (plain && (r.complaint || r.subject))
    return <span>{r.complaint?.reference ?? r.subject?.displayName}</span>;
  if (r.complaint)
    return (
      <Link
        className="font-semibold text-primary underline"
        href={"/complaints?id=" + r.complaint.id}
      >
        {r.complaint.reference}, {r.complaint.customerName}
      </Link>
    );
  if (r.subject)
    return (
      <Link
        className="font-semibold text-primary underline"
        href={"/administration/employees?id=" + r.subject.id}
      >
        {r.subject.displayName}
      </Link>
    );
  const thing =
    r.customer ?? r.dealer ?? r.productModel ?? r.zone ?? r.state ?? null;
  if (thing) return thing.name + " (" + thing.code + ")";
  return r.unit?.serialCanonical ?? r.plant?.name ?? "";
}
export function ActivityView({ data: d }: { data: Activity }) {
  const { f } = d;
  const link = (page: number) =>
    "/activity?" + new URLSearchParams({ ...f, page: String(page) });
  return (
    <>
      <p className="hint">
        {d.global
          ? "Every change in the CRM. Entries cannot be edited or deleted."
          : "Every change in your plants. Entries cannot be edited or deleted."}
      </p>
      <form
        action="/activity"
        className="grid items-end gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1.5fr_1fr_1fr_auto]"
      >
        <label>
          Person, complaint, customer or serial
          <input type="search" name="q" defaultValue={f.q} maxLength={100} />
        </label>
        <label>
          About
          <select name="area" defaultValue={f.area}>
            <option value="">Everything</option>
            {Object.entries(areas).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          From
          <input type="date" name="from" defaultValue={f.from} />
        </label>
        <label>
          To
          <input type="date" name="to" defaultValue={f.to} />
        </label>
        <div className="flex gap-2">
          <button className="primary">Show</button>
          {(f.q || f.area || f.from || f.to) && (
            <Link className="secondary" href="/activity">
              Clear
            </Link>
          )}
        </div>
      </form>
      {d.rows.length ? (
        <ul className="divide-y rounded-2xl border bg-card">
          {d.rows.map((r) => (
            <li
              key={r.id}
              className="grid gap-x-6 gap-y-1 px-4 py-3 text-sm wrap-anywhere sm:px-6 md:grid-cols-[11rem_12rem_minmax(0,1fr)]"
            >
              <time
                dateTime={r.occurredAt.toISOString()}
                className="text-muted-foreground tabular-nums"
              >
                {stamp(r.occurredAt)}
              </time>
              <strong>{r.actor?.displayName ?? "Customer or system"}</strong>
              <span>
                {describe(r.action)}
                <span className="block">
                  <About row={r} plain={d.developer} />
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="Nothing matches">Change or clear the filters.</Empty>
      )}
      <Pager page={f.page} more={d.more} link={link} />
    </>
  );
}
