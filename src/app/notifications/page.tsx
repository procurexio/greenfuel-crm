import Link from "next/link";
import { Workspace } from "@/components/layout/workspace";
import { adminToken } from "@/features/admin/server";
import { AdminForm } from "@/features/admin/components/form";
import type { Params } from "@/features/admin/schemas";
import {
  deliveries,
  display,
  statuses,
} from "@/features/notifications/server/management";
import { policy } from "@/features/notifications/server/registry";
import { update } from "./actions";
const date = (time: Date | null) =>
  time?.toISOString().slice(0, 16).replace("T", " ") ?? "—";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const { global, f, policies, rows, more, invalidFilters } = await deliveries(
    await adminToken("complaints.read"),
    await searchParams,
  );
  const link = (page: number) =>
    "/notifications?" + new URLSearchParams({ ...f, page: String(page) });
  return (
    <Workspace page="Email Notifications">
      <section className="rounded-xl bg-brand p-5 text-white">
        <h2 className="text-xl font-semibold">
          Delivery history · {global ? "All plants" : "Your plants"}
        </h2>
        <p>Times in UTC. SMTP acceptance does not confirm inbox delivery.</p>
      </section>
      <details className="rounded-xl border bg-white p-5">
        <summary className="cursor-pointer font-semibold">
          Event policies · {policies.filter((p) => p.on).length} enabled
        </summary>
        <p className="my-3 text-sm">
          Sending also requires a separately enabled worker. New routes need
          business approval before activation.
        </p>
        {policies.map((e) => (
          <div
            className="flex flex-wrap items-center justify-between gap-3 border-t py-3"
            key={e.type}
          >
            <div>
              <strong>{e.title}</strong>
              <p className="text-sm">
                {e.roles.join(", ")} · {e.on ? "Enabled" : "Disabled"}
              </p>
              <p className="text-sm text-muted-foreground">{e.copy}</p>
            </div>
            {global && e.type !== "escalation.raise" && (
              <AdminForm
                action={update}
                label={e.on ? "Disable" : "Enable"}
                confirm={"Confirm policy change for " + e.title + "?"}
              >
                <input
                  type="hidden"
                  name="action"
                  value={e.on ? "disable" : "enable"}
                />
                <input type="hidden" name="type" value={e.type} />
              </AdminForm>
            )}
          </div>
        ))}
      </details>
      {invalidFilters && (
        <p role="alert">
          Invalid filters were cleared. Showing authorized deliveries.
        </p>
      )}
      <form className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label>
          Complaint or employee
          <input name="q" defaultValue={f.q} />
        </label>
        <label>
          Event
          <select name="type" defaultValue={f.type}>
            <option value="">All events</option>
            {policies.map((p) => (
              <option key={p.type} value={p.type}>
                {p.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select name="status" defaultValue={f.status}>
            <option value="">All statuses</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {display(s)}
              </option>
            ))}
          </select>
        </label>
        <button className="primary">Apply</button>
      </form>
      <div className="divide-y rounded-xl border bg-white">
        {!rows.length && <p className="p-5">No matching deliveries.</p>}
        {rows.map((r) => (
          <article
            key={r.id}
            className="grid gap-3 p-5 text-sm wrap-anywhere md:grid-cols-3"
          >
            <div>
              <strong>{policy(r.eventType)?.title}</strong>
              <p>
                {r.plant.name} · {r.name}
              </p>
              {r.missing && (
                <p className="text-red-800">Email missing or invalid</p>
              )}
              {r.complaint && (
                <Link
                  className="text-primary underline"
                  href={"/complaints?id=" + r.complaint.id}
                >
                  {r.complaint.reference}
                </Link>
              )}
            </div>
            <div>
              Created {date(r.createdAt)}
              <p>Last attempt {date(r.lastAttemptAt)}</p>
              <p>
                {r.sentAt
                  ? "Accepted " + date(r.sentAt)
                  : r.status === "PENDING"
                    ? "Eligible " + date(r.nextAttemptAt)
                    : ""}
              </p>
            </div>
            <div>
              <strong>{display(r.status)}</strong> · {r.attempts} / 5
              <p>{r.lastError}</p>
              {global &&
                r.complaint &&
                ["SKIPPED", "FAILED"].includes(r.status) && (
                  <AdminForm
                    action={update}
                    label="Retry"
                    confirm="Queue again after checking eligibility?"
                  >
                    <input type="hidden" name="action" value="retry" />
                    <input type="hidden" name="id" value={r.id} />
                  </AdminForm>
                )}
            </div>
          </article>
        ))}
      </div>
      <div className="flex gap-4">
        {f.page > 1 && <Link href={link(f.page - 1)}>Previous</Link>} Page{" "}
        {f.page} {more && <Link href={link(f.page + 1)}>Next</Link>}
      </div>
    </Workspace>
  );
}
