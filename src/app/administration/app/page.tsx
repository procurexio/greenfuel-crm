import { Workspace } from "@/components/layout/workspace";
import { Badge } from "@/components/ui/badge";
import { Paged } from "@/components/ui/paged";
import { Empty, Fold, Notice, Panel } from "@/components/ui/panel";
import { AdminForm } from "@/features/admin/components/form";
import { adminToken } from "@/features/admin/server";
import { mailStatus, releaseList } from "@/features/mobile/manage";
import { invitesOn } from "@/features/releases/service";
import { stamp } from "@/lib/time";
import { savePush, saveRelease } from "./actions";
const state = {
  published: "Published",
  withdrawn: "Withdrawn",
  draft: "Draft",
};
const platform = { android: "Android", ios: "iPhone and iPad" };
export default async function Page() {
  const token = await adminToken();
  const { items } = await releaseList(token);
  const { events } = await mailStatus(token, {});
  const push = process.env.PUSH_NOTIFICATIONS_ENABLED === "true";
  return (
    <Workspace page="Mobile App">
      {(!push || !invitesOn()) && (
        <Notice>
          {!push && (
            <p>
              <strong>Push messages are switched off.</strong> Choices below are
              kept and count once IT switches them on.
            </p>
          )}
          {!invitesOn() && (
            <p>
              <strong>App invitations are not emailed yet.</strong> On an
              employee&apos;s page, use “Get a link to share” instead.
            </p>
          )}
        </Notice>
      )}
      <Panel title="Versions">
        {!items.length && (
          <Empty title="No version yet">
            Add the first build below. Employees can install the app as soon as
            you publish it.
          </Empty>
        )}
        <ul className="divide-y">
          {items.map((r) => (
            <li key={r.id} className="grid gap-3 py-4 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <strong className="text-lg">
                  {platform[r.platform]} {r.version}
                </strong>
                <Badge tone={r.state === "published" ? "good" : "neutral"}>
                  {state[r.state]}
                </Badge>
                <span className="hint">
                  Build {r.build}
                  {r.publishedAt &&
                    ", published " + stamp(new Date(r.publishedAt))}
                  {r.minimumBuild > 1 &&
                    ", oldest build allowed " + r.minimumBuild}
                </span>
              </div>
              <p className="text-sm whitespace-pre-wrap">{r.notes}</p>
              <div>
                {r.actions
                  .filter((a) => a.key !== "minimum")
                  .map((a) => (
                    <AdminForm
                      key={a.key}
                      action={saveRelease}
                      label={a.button}
                      tone={a.danger ? "secondary" : "primary"}
                      confirm={a.help}
                    >
                      <input
                        type="hidden"
                        name="action"
                        value={a.hidden.action}
                      />
                      <input type="hidden" name="id" value={r.id} />
                    </AdminForm>
                  ))}
              </div>
              {r.state === "published" && (
                <details className="text-sm">
                  <summary className="min-h-11 content-center font-medium text-primary">
                    Oldest build that may be used
                  </summary>
                  <AdminForm
                    action={saveRelease}
                    label="Save"
                    tone="secondary"
                    confirm="Older apps must update before they can continue."
                  >
                    <input type="hidden" name="action" value="minimum" />
                    <input type="hidden" name="id" value={r.id} />
                    <label>
                      Build number
                      <input
                        type="number"
                        name="minimumBuild"
                        min={1}
                        max={r.build}
                        defaultValue={r.minimumBuild}
                        required
                      />
                      <span className="hint">
                        Leave it at 1 for no forced update.
                      </span>
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        name="approved"
                        value="yes"
                        required
                      />
                      GreenFuel approved this forced update
                    </label>
                  </AdminForm>
                </details>
              )}
            </li>
          ))}
        </ul>
      </Panel>
      <Fold key={items.length} title="Add a version" open={!items.length}>
        <AdminForm action={saveRelease} label="Save as draft">
          <input type="hidden" name="action" value="create" />
          <div className="grid gap-4 sm:grid-cols-3">
            <label>
              Phone
              <select name="platform" required defaultValue="android">
                <option value="android">Android</option>
                <option value="ios">iPhone and iPad</option>
              </select>
            </label>
            <label>
              Version
              <input
                name="version"
                required
                pattern="\d{1,4}\.\d{1,4}\.\d{1,4}"
                title="For example 1.2.0"
                placeholder="1.2.0"
              />
            </label>
            <label>
              Build number
              <input name="build" type="number" min={1} required />
            </label>
            <label className="sm:col-span-3">
              APK file name, or iPhone installation link
              <input name="source" required maxLength={1000} />
              <span className="hint">
                For Android, first copy the signed APK to the releases folder on
                the server.
              </span>
            </label>
            <label className="sm:col-span-3">
              What is new?
              <textarea name="notes" required maxLength={2000} rows={3} />
            </label>
          </div>
        </AdminForm>
      </Fold>
      <Fold
        title="Push messages"
        note={events.filter((e) => e.push).length + " on"}
      >
        <p className="text-sm">
          These events reach the phones of the people concerned. Every event
          needs GreenFuel&apos;s approval. Emails are chosen separately under
          Email notifications.
        </p>
        <Paged as="div" label="Push messages">
          {events.map((e) => (
            <div
              key={e.type}
              className="flex flex-wrap items-center justify-between gap-3 border-t py-3"
            >
              <div>
                <strong>{e.title}</strong>
                <p className="text-sm text-muted-foreground">
                  {e.audience} · {e.push ? "On" : "Off"}
                </p>
              </div>
              {e.canChange && (
                <AdminForm
                  action={savePush}
                  label={e.push ? "Switch off" : "Switch on"}
                  tone="secondary"
                  confirm={
                    (e.push ? "Stop" : "Start") +
                    " push messages for “" +
                    e.title +
                    "”?"
                  }
                >
                  <input
                    type="hidden"
                    name="action"
                    value={e.push ? "disable" : "enable"}
                  />
                  <input type="hidden" name="type" value={e.type} />
                </AdminForm>
              )}
            </div>
          ))}
        </Paged>
      </Fold>
    </Workspace>
  );
}
