import Link from "next/link";
import type { ReactNode } from "react";
import { Pager } from "@/components/ui/list";
import { Modal } from "@/components/ui/modal";
import { describe } from "@/features/activity/schemas";
import { size } from "../schemas";
import { stamp } from "@/lib/time";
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
  form,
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
    plantId?: string;
    new?: string;
  };
  count: number;
  children: ReactNode;
  // The window for a new record. Shown when the address asks for it.
  form?: { title: string; intro?: ReactNode; content: ReactNode };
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
      ...(filters.plantId && { plantId: filters.plantId }),
    });
  return (
    <section className="grid min-w-0 gap-5">
      {form && filters.new && canCreate && (
        <Modal title={form.title} intro={form.intro} close={href(page)}>
          {form.content}
        </Modal>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">{section}</p>
          <h2 className="text-2xl font-semibold">{title} directory</h2>
        </div>
        {canCreate && (
          <Link className="primary" scroll={false} href={href(page) + "&new=1"}>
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
            {count} {count === 1 ? "record" : "records"}
          </span>
          <Pager page={page} total={pages} more={page < pages} link={href} />
        </div>
      </div>
    </section>
  );
}
export function History({
  events,
  page,
  path,
  title = "Recent activity",
}: {
  page: number;
  // Address of the record, ending where the page number goes.
  path: string;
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
        {events.slice(0, size).map((e) => (
          <li
            key={e.id}
            className="flex flex-wrap justify-between gap-2 py-3 text-sm"
          >
            <span>{describe(e.action)}</span>
            <span className="text-muted-foreground">
              {e.actor?.displayName} · {stamp(e.occurredAt)}
            </span>
          </li>
        ))}
      </ol>
      <Pager
        stay
        label={title + " pages"}
        page={page}
        more={events.length > size}
        link={(n) => path + "&log=" + n}
      />
    </section>
  );
}
