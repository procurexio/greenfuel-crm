import { Paged } from "@/components/ui/paged";
import { endSession, savePassword, saveSettings } from "@/app/account/actions";
import { roleNames } from "@/config/roles";
import { Badge } from "@/components/ui/badge";
import { Facts, Notice, Panel } from "@/components/ui/panel";
import { Tabs } from "@/components/ui/tabs";
import { initials } from "@/components/layout/names";
import { stamp } from "@/lib/time";
import { AdminForm } from "../admin/components/form";
import { PasswordFields, TextSizeField } from "./fields";
import { accountTabs, tabHref, type AccountTab } from "./options";
import type { account } from "./service";
import type { Preferences } from "./preferences";
type Data = Awaited<ReturnType<typeof account>>;
const messages: Record<string, string> = {
  password:
    "Password changed. You stay signed in here. Every other device was signed out.",
  session: "Done. The other sign-in has ended.",
  settings: "Settings saved.",
};
export function AccountView({
  tab,
  done,
  settings,
  pages,
  ...data
}: Data & {
  tab: AccountTab;
  done: string;
  settings: Preferences;
  pages: { href: string; title: string }[];
}) {
  return (
    <>
      <Tabs
        label="Account"
        items={Object.entries(accountTabs).map(([key, title]) => ({
          title,
          href: tabHref(key as AccountTab),
          current: key === tab,
        }))}
      />
      {Object.hasOwn(messages, done) && (
        <div role="status">
          <Notice tone="info">{messages[done]}</Notice>
        </div>
      )}
      {tab === "profile" ? (
        <Profile {...data} />
      ) : tab === "security" ? (
        <Security {...data} />
      ) : (
        <Settings settings={settings} pages={pages} />
      )}
    </>
  );
}
function Profile({ user, profile, sessions }: Data) {
  const held = new Set(user.grants.map((g) => g.role));
  const current = sessions.find((s) => s.current);
  return (
    <>
      <Panel>
        <div className="flex min-w-0 items-center gap-4">
          <span
            aria-hidden
            className="grid size-16 shrink-0 place-items-center rounded-full bg-tint text-xl font-semibold text-primary"
          >
            {initials(user.displayName)}
          </span>
          <div className="min-w-0">
            <h2 className="text-2xl font-semibold">{user.displayName}</h2>
            <p className="text-muted-foreground">
              {[...held].map((r) => roleNames[r]).join(", ")}
            </p>
          </div>
        </div>
        <Facts
          data={{
            "Login ID": profile.loginKey,
            Email: profile.email ?? "Not added",
            "Signed in": current && stamp(current.createdAt),
            "Account created": stamp(profile.createdAt).split(",")[0],
          }}
        />
        <p className="hint">
          {profile.email
            ? "You can sign in with your login ID or your email. "
            : "Once an email is added, you can also sign in with it. "}
          {held.has("APPLICATION_ADMIN") || held.has("DEVELOPER")
            ? "Every sign-in also needs a code from this mailbox. Your name, email and login ID are changed only on the server."
            : held.has("PLANT_ADMIN")
              ? "To change your name or email, contact IT."
              : "To change your name or email, contact your Plant Admin."}
        </p>
      </Panel>
      <Panel title="Your access">
        <ul className="divide-y">
          {user.grants.map((g) => (
            <li
              className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
              key={g.role + g.plantId}
            >
              <Badge tone="brand">{roleNames[g.role]}</Badge>
              <span>
                {g.plantId
                  ? g.plantName
                  : g.role === "DEVELOPER"
                    ? "System"
                    : "All plants"}
              </span>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
function Security({ profile, sessions }: Data) {
  const others = sessions.filter((s) => !s.current);
  return (
    <>
      <Panel title="Change password">
        <AdminForm action={savePassword} label="Change password">
          <PasswordFields login={profile.loginKey} />
        </AdminForm>
      </Panel>
      <Panel title="Where you are signed in">
        <p className="hint">
          A sign-in ends by itself after 8 hours. If you do not recognise one,
          sign it out and change your password.
        </p>
        <Paged label="Sign-ins" size={5} className="divide-y">
          {sessions.map((s) => (
            <li
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div>
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  Signed in {stamp(s.createdAt)}
                  {s.current && <Badge tone="good">This device</Badge>}
                </p>
                <p className="hint">Ends {stamp(s.expiresAt)}</p>
              </div>
              {!s.current && (
                <AdminForm
                  action={endSession}
                  label="Sign out"
                  tone="secondary"
                >
                  <input type="hidden" name="id" value={s.id} />
                </AdminForm>
              )}
            </li>
          ))}
        </Paged>
        {others.length > 1 && (
          <AdminForm
            action={endSession}
            label="Sign out everywhere else"
            confirm="Sign out all your other devices?"
            tone="secondary"
          />
        )}
      </Panel>
    </>
  );
}
function Settings({
  settings,
  pages,
}: {
  settings: Preferences;
  pages: { href: string; title: string }[];
}) {
  return (
    <Panel title="Settings">
      <p className="hint">Saved for you on this device.</p>
      <AdminForm action={saveSettings} label="Save settings">
        <TextSizeField initial={settings.text} />
        <label className="max-w-sm">
          Page to open after signing in
          <select name="start" defaultValue={settings.start}>
            {pages.map((p) => (
              <option key={p.href} value={p.href}>
                {p.title}
              </option>
            ))}
          </select>
        </label>
      </AdminForm>
    </Panel>
  );
}
