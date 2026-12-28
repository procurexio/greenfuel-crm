import { Pager } from "@/components/ui/list";
import { Paged } from "@/components/ui/paged";
import Link from "next/link";
import { Workspace } from "@/components/layout/workspace";
import { adminToken } from "@/features/admin/server";
import { Badge } from "@/components/ui/badge";
import { updates } from "@/features/tracking/messages";
import { Fold, Notice, Panel } from "@/components/ui/panel";
import { AdminForm } from "@/features/admin/components/form";
import type { Params } from "@/features/admin/schemas";
import {
  deliveries,
  display,
  statuses,
} from "@/features/notifications/server/management";
import { policy } from "@/features/notifications/server/registry";
import { update } from "./actions";
import { mailReasons, type MailOutcome } from "@/features/passwords/schemas";
import { mailState, passwordMails } from "@/features/passwords/service";
import { stamp } from "@/lib/time";
const date = (time: Date | null) => (time ? stamp(time) : "—");
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const params = await searchParams;
  const token = await adminToken("complaints.read");
  const { global, f, policies, customers, rows, more, invalidFilters } =
    await deliveries(token, params);
  const passwords = await passwordMails(token, params.mails);
  const state = mailState();
  const link = (page: number) =>
    "/notifications?" + new URLSearchParams({ ...f, page: String(page) });
  return (
    <Workspace page="Email Notifications">
      <section className="rounded-xl bg-brand p-5 text-white">
        <h2 className="text-xl font-semibold">
          Delivery history · {global ? "All plants" : "Your plants"}
        </h2>
        <p>SMTP acceptance does not confirm inbox delivery.</p>
      </section>
      {state !== "ready" && (
        <Notice>
          <strong>
            {state === "off"
              ? "Email is switched off."
              : "The mail settings are incomplete."}
          </strong>{" "}
          Nothing is sent until IT{" "}
          {state === "off"
            ? "sets EMAIL_NOTIFICATIONS_ENABLED=true and restarts the CRM."
            : "corrects the mail settings and restarts the CRM."}{" "}
          Invitations and password resets still work with a link to share.
        </Notice>
      )}
      <Fold
        title="Invitations and password resets"
        note={passwords.rows.length ? undefined : "None yet"}
        open={passwords.rows.length > 0}
      >
        <ul className="divide-y text-sm">
          {passwords.rows.map((p) => (
            <li
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3"
            >
              <span>
                <strong>{p.to}</strong> · {p.by}
                <span className="hint block">
                  {p.outcome === "sent"
                    ? "Accepted by the mail server."
                    : mailReasons[p.outcome as Exclude<MailOutcome, "sent">]}
                </span>
              </span>
              <span className="flex items-center gap-3">
                {stamp(p.at)}
                <Badge tone={p.outcome === "sent" ? "good" : "bad"}>
                  {p.outcome === "sent" ? "Sent" : "Not sent"}
                </Badge>
              </span>
            </li>
          ))}
        </ul>
        <Pager
          stay
          label="Password email pages"
          page={passwords.page}
          more={passwords.more}
          link={(n) => link(f.page) + "&mails=" + n}
        />
      </Fold>
      <Panel title="Emails to customers and dealers">
        <p className="text-sm">
          {customers
            ? "On. They get an email with a tracking link when a case is registered, a visit is booked, plant repair is approved, the product is sent and the case is closed."
            : "Off. A Plant Admin can still email the tracking link from a case."}
        </p>
        {!process.env.CRM_ENV?.startsWith("prod") && (
          <p className="hint">
            This is not the live system, so only EMAIL_TEST_RECIPIENT receives
            them.
          </p>
        )}
        {global && (
          <AdminForm
            action={update}
            label={customers ? "Switch off" : "Switch on"}
            confirm={
              customers
                ? "Stop these emails for every plant?"
                : "Start these emails for every plant?"
            }
          >
            <input
              type="hidden"
              name="action"
              value={customers ? "disable" : "enable"}
            />
            <input type="hidden" name="type" value={updates} />
          </AdminForm>
        )}
      </Panel>
      <details className="rounded-xl border bg-white p-5">
        <summary className="cursor-pointer font-semibold">
          Event policies · {policies.filter((p) => p.on).length} enabled
        </summary>
        <p className="my-3 text-sm">
          Sending also requires a separately enabled worker. New routes need
          business approval before activation.
        </p>
        <Paged as="div" label="Event policies">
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
        </Paged>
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
      <Pager page={f.page} more={more} link={link} />
    </Workspace>
  );
}
