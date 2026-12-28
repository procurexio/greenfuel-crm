import type { ReactNode } from "react";
import { AdminForm } from "@/features/admin/components/form";
import { Badge } from "@/components/ui/badge";
import { Pager } from "@/components/ui/list";
import { Empty, Facts, Panel } from "@/components/ui/panel";
import { Tabs } from "@/components/ui/tabs";
import { stamp } from "@/lib/time";
import { solveError } from "@/app/system/actions";
import type { Errors, Health } from "./service";
const bytes = (n: number) =>
  n >= 1e9 ? (n / 1e9).toFixed(1) + " GB" : Math.round(n / 1e6) + " MB";
const span = (s: number) =>
  s < 3600
    ? Math.max(1, Math.round(s / 60)) + " min"
    : s < 172800
      ? Math.round(s / 3600) + " hours"
      : Math.round(s / 86400) + " days";
function Light({ ok, children }: { ok: boolean; children: ReactNode }) {
  return <Badge tone={ok ? "good" : "bad"}>{children}</Badge>;
}
export function SystemTabs({ tab, open }: { tab: string; open?: number }) {
  return (
    <Tabs
      label="System"
      items={[
        { title: "Health", href: "/system", current: tab === "health" },
        {
          title: "Errors" + (open ? " (" + open + ")" : ""),
          href: "/system?tab=errors",
          current: tab === "errors",
        },
      ]}
    />
  );
}
export function HealthView({ data: d }: { data: Health }) {
  const { app, db, counts: c } = d;
  // Below a tenth, or below 5 GB, photos and backups will soon fail.
  const room =
    d.storage && d.storage.free > 5e9 && d.storage.free / d.storage.total > 0.1;
  const waiting = d.queue.filter((q) =>
    ["PENDING", "PROCESSING"].includes(q.status),
  );
  const failed = d.queue
    .filter((q) => q.status === "FAILED")
    .reduce((n, q) => n + q.count, 0);
  return (
    <div className="grid min-w-0 gap-5 lg:grid-cols-2">
      <Panel
        title="Application"
        aside={
          <Light ok={!c.errors}>
            {c.errors
              ? c.errors + (c.errors === 1 ? " open error" : " open errors")
              : "No open errors"}
          </Light>
        }
      >
        <Facts
          data={{
            Version: app.version,
            Stage: app.stage,
            "Running for": span(app.seconds),
            "Next.js": app.next,
            "Node.js": app.node,
            Memory: bytes(app.memory),
          }}
        />
      </Panel>
      <Panel
        title="Database"
        aside={
          <Light ok={!db.broken}>
            {db.broken ? "Migration problem" : "Migrations complete"}
          </Light>
        }
      >
        <Facts
          data={{
            Name: db.name,
            PostgreSQL: db.version.split(" ")[0],
            Migrations: db.migrations + ", newest " + db.newest,
            "This page took": d.milliseconds + " ms",
            Size: bytes(db.bytes),
            Connections: String(db.connections),
          }}
        />
      </Panel>
      <Panel
        title="Email"
        aside={
          <Light ok={d.mail === "ready"}>
            {d.mail === "ready"
              ? "Switched on"
              : d.mail === "off"
                ? "Switched off"
                : "Settings incomplete"}
          </Light>
        }
      >
        <Facts
          data={{
            Waiting: waiting.length
              ? waiting
                  .map((q) => q.count + " to " + q.queue.toLowerCase())
                  .join(", ")
              : "None",
            Failed: String(failed),
            "Last to an employee": c.lastSent ? stamp(c.lastSent) : "Never",
            "Last to a customer": c.lastCustomer
              ? stamp(c.lastCustomer)
              : "Never",
          }}
        />
      </Panel>
      <Panel
        title="Photo storage"
        aside={
          <Light ok={!!room}>
            {!d.storage
              ? "Not available"
              : room
                ? "Enough room"
                : "Low on space"}
          </Light>
        }
      >
        <Facts
          data={{
            Folder: !d.storage
              ? "Cannot be read"
              : d.storage.ready
                ? "In use"
                : "Created with the first photo",
            "Free space":
              d.storage &&
              bytes(d.storage.free) + " of " + bytes(d.storage.total),
            Photos: c.photos + ", " + bytes(c.photoBytes),
          }}
        />
      </Panel>
      <Panel title="Sign-ins">
        <Facts
          data={{
            "Signed in now": String(c.sessions),
            "Refused in 24 hours": String(c.refused),
            "Wrong codes in 24 hours": String(c.wrong),
            "Active employees": String(c.employees),
          }}
        />
      </Panel>
      <Panel title="Settings and size">
        <ul className="grid gap-2 text-sm">
          {d.settings.map((s) => (
            <li
              key={s.name}
              className="flex items-center justify-between gap-3"
            >
              {s.name}
              <Light ok={s.ok}>{s.ok ? "Set" : "Missing"}</Light>
            </li>
          ))}
        </ul>
        <p className="hint">
          {c.complaints} complaints, {c.open} open. Values of settings are never
          shown.
        </p>
      </Panel>
    </div>
  );
}
export function ErrorsView({ data: d }: { data: Errors }) {
  const { f } = d;
  const link = (page: number, show = f.show) =>
    "/system?" +
    new URLSearchParams({ tab: "errors", show, page: String(page) });
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="hint">
          The same error is counted once. Names, numbers and addresses are
          removed before saving.
        </p>
        <a
          className="secondary"
          href={link(1, f.show === "open" ? "solved" : "open")}
        >
          {f.show === "open" ? "Show solved" : "Show open"}
        </a>
      </div>
      {d.rows.length ? (
        <ul className="grid gap-4">
          {d.rows.map((e) => (
            <li
              key={e.fingerprint}
              className="grid min-w-0 gap-3 rounded-2xl border bg-card p-4 text-sm wrap-anywhere sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 basis-72">
                  <strong className="block text-base">{e.message}</strong>
                  <span className="text-muted-foreground">
                    {[e.place, e.name, e.code].filter(Boolean).join(", ")}
                  </span>
                </div>
                <Badge tone={e.solvedAt ? "good" : "bad"}>
                  {e.count === 1 ? "Once" : e.count + " times"}
                </Badge>
              </div>
              <p className="hint">
                First {stamp(e.firstAt)}, last {stamp(e.lastAt)}
              </p>
              {e.trace && (
                <details>
                  <summary className="min-h-8 font-semibold text-primary">
                    Where in the code
                  </summary>
                  <pre className="mt-2 max-h-72 overflow-auto rounded-xl bg-muted p-3 text-xs">
                    {e.trace}
                  </pre>
                </details>
              )}
              {!e.solvedAt && (
                <AdminForm
                  action={solveError}
                  label="Mark as solved"
                  tone="secondary"
                >
                  <input type="hidden" name="id" value={e.fingerprint} />
                </AdminForm>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <Empty
          title={f.show === "open" ? "No open errors" : "Nothing solved yet"}
        >
          An error that comes back after it was solved opens again.
        </Empty>
      )}
      <Pager page={f.page} more={d.more} link={link} />
    </>
  );
}
