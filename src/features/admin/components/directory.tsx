import Link from "next/link";
import type { ReactNode } from "react";
import { size } from "../schemas";
export function Status({ active }: { active: boolean }) {
  return (
    <span
      className={
        "rounded-full px-3 py-1 text-xs font-semibold " +
        (active ? "bg-green-100 text-primary" : "bg-slate-100 text-slate-700")
      }
    >
      {active ? "Active" : "Inactive"}
    </span>
  );
}
export function Directory({
  path,
  title,
  filters,
  count,
  children,
  controls,
  statusLabel = "Status",
  searchMax = 100,
  section = "Administration",
  canCreate = true,
}: {
  path: string;
  title: string;
  filters: {
    page: number;
    q: string;
    status: string;
    sort?: string;
    role?: string;
  };
  count: number;
  children: ReactNode;
  controls?: ReactNode;
  statusLabel?: string;
  searchMax?: number;
  section?: string;
  canCreate?: boolean;
}) {
  const { page, q, status } = filters;
  const pages = Math.max(1, Math.ceil(count / size));
  const href = (n: number) =>
    path +
    "?" +
    new URLSearchParams({
      q,
      status,
      page: String(n),
      ...(filters.sort && { sort: filters.sort }),
      ...(filters.role && { role: filters.role }),
    });
  return (
    <section className="grid min-w-0 gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">{section}</p>
          <h2 className="text-2xl font-semibold">{title} directory</h2>
        </div>
        {canCreate && (
          <Link className="primary" href={path + "?new=1"}>
            + Add {title}
          </Link>
        )}
      </div>
      <div className="overflow-hidden rounded-2xl border bg-white shadow-sm">
        <form className="flex flex-wrap items-end gap-3 p-5" action={path}>
          <label className="min-w-0 flex-[1_1_12rem]">
            Search
            <input
              type="search"
              name="q"
              defaultValue={q}
              maxLength={searchMax}
              placeholder={"Search " + title.toLowerCase() + "s"}
            />
          </label>
          <label>
            {statusLabel}
            <select name="status" defaultValue={status}>
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
          {controls}
          <button className="secondary">Apply</button>
          <Link
            href={path}
            className="flex min-h-11 items-center px-2 text-sm text-primary underline"
          >
            Clear
          </Link>
        </form>
        <ul className="divide-y border-y">{children}</ul>
        {(!count || page > pages) && (
          <p className="p-8 text-center text-muted-foreground">
            No matching records. Try clearing the filters.
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 p-5 text-sm">
          <span>
            {count} {count === 1 ? "record" : "records"} · Page {page} of{" "}
            {pages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link className="secondary" href={href(page - 1)}>
                Previous
              </Link>
            )}
            {page < pages && (
              <Link className="secondary" href={href(page + 1)}>
                Next
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
export function History({
  events,
  title = "Recent activity",
}: {
  title?: string;
  events: {
    id: string;
    action: string;
    occurredAt: Date;
    actor: { displayName: string } | null;
  }[];
}) {
  return (
    <section className="rounded-xl border bg-white p-5">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {!events.length && <p>No activity recorded.</p>}
      <ol className="divide-y">
        {events.map((e) => (
          <li
            key={e.id}
            className="flex flex-wrap justify-between gap-2 py-3 text-sm"
          >
            <span className="capitalize">{e.action.replaceAll(".", " ")}</span>
            <span className="text-muted-foreground">
              {e.actor?.displayName} ·{" "}
              {e.occurredAt.toISOString().slice(0, 16).replace("T", " ")} UTC
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
