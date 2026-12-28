import { Paged } from "@/components/ui/paged";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { roleNames as roles } from "@/config/roles";
import {
  Directory,
  History,
  Status,
} from "@/features/admin/components/directory";
import { AdminForm } from "@/features/admin/components/form";
import { saveEmployee } from "@/app/administration/employees/actions";
import { mailReasons } from "../passwords/schemas";
import { Access, RoleFields, type Records } from "./access";
const path = "/administration/employees";
export function EmployeeView({
  employee: e,
  shared,
  globalAccess,
  plants,
  filters,
  rows,
  count,
  invited,
}: Records & { invited?: string }) {
  if (filters.id && !e) notFound();
  if (!e && !filters.new)
    return (
      <Directory
        path={path}
        title="Employee"
        count={count}
        filters={filters}
        controls={
          <>
            <label>
              Role
              <select name="role" defaultValue={filters.role}>
                <option value="">All roles</option>
                {Object.entries(roles)
                  .filter(([role]) => globalAccess || !role.endsWith("_ADMIN"))
                  .map(([key, title]) => (
                    <option key={key} value={key}>
                      {title}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Sort by
              <select name="sort" defaultValue={filters.sort}>
                <option value="name">Name</option>
                <option value="login">Login ID</option>
                <option value="recent">Newest</option>
              </select>
            </label>
          </>
        }
      >
        {rows.map((r) => (
          <li key={r.id}>
            <Link
              href={path + "?id=" + r.id}
              className="flex flex-wrap items-center gap-3 p-5 hover:bg-muted"
            >
              <div className="min-w-0 flex-1">
                <strong>{r.displayName}</strong>
                <p className="text-sm text-muted-foreground">{r.loginKey}</p>
                <p className="mt-1 text-sm text-primary">
                  {[...new Set(r.memberships.map((m) => roles[m.role]))].join(
                    " · ",
                  )}
                </p>
              </div>
              <Status active={r.active} />
              <span aria-hidden>›</span>
            </Link>
          </li>
        ))}
      </Directory>
    );
  const global = e?.memberships.some((m) => m.role === "APPLICATION_ADMIN");
  return (
    <>
      <Link className="text-sm font-medium text-primary" href={path}>
        ← All employees
      </Link>
      {!e && !plants.length ? (
        <Card className="px-5">
          An active plant is required for onboarding.
          <Link className="primary" href="/administration/plants">
            Manage plants
          </Link>
        </Card>
      ) : (
        <Card className="min-w-0 px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-2xl font-semibold">
              {e?.displayName ?? "Add employee"}
            </h2>
            {e && <Status active={e.active} />}
          </div>
          {e && invited === "sent" && (
            <p role="status" className="rounded-xl bg-tint p-4 text-sm">
              Added. An invitation was sent to {e.email}.
            </p>
          )}
          {e && invited && Object.hasOwn(mailReasons, invited) && (
            <p
              role="status"
              className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
            >
              Added. {mailReasons[invited as keyof typeof mailReasons]} Use “Get
              a link to share” under Password and pass it on.
            </p>
          )}
          {e && e.assignedJobs.length > 0 && (
            <section className="grid gap-2 rounded-lg bg-amber-50 p-4">
              <strong>Outstanding complaints</strong>
              <p>
                A Plant Admin must transfer these before removing the relevant
                engineer access.
              </p>
              <Paged
                as="div"
                label="Outstanding complaints"
                className="grid gap-2"
              >
                {e.assignedJobs.map(({ complaint: c }) => (
                  <Link
                    key={c.id}
                    className="text-primary underline"
                    href={"/complaints?id=" + c.id}
                  >
                    {c.reference} · {c.plant.name}
                  </Link>
                ))}
              </Paged>
            </section>
          )}
          {shared && e ? (
            <p>
              {e.loginKey} · {e.email ?? "No email"}
              <br />
              Shared account. Contact IT for profile and account changes.
            </p>
          ) : (
            <AdminForm
              key={e?.id ?? "create"}
              label={e ? "Save profile" : "Add employee and invite"}
              action={saveEmployee}
            >
              <input type="hidden" name="kind" value={e ? "edit" : "create"} />
              {e && <input type="hidden" name="id" value={e.id} />}
              <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                <label>
                  Display name
                  <input
                    name="displayName"
                    defaultValue={e?.displayName}
                    maxLength={150}
                    required
                  />
                </label>
                <label>
                  Login ID
                  <input
                    name="loginKey"
                    readOnly={global || (!globalAccess && !!e)}
                    autoCapitalize="none"
                    maxLength={128}
                    required
                    defaultValue={e?.loginKey}
                  />
                </label>
                <label className="sm:col-span-2">
                  Email address
                  <input
                    type="email"
                    name="email"
                    maxLength={254}
                    defaultValue={e?.email ?? ""}
                  />
                  <span className="hint">
                    Used for invitations and case emails. It also works for
                    signing in.
                  </span>
                </label>
              </div>
              {!e && (
                <>
                  <RoleFields globalAccess={globalAccess} plants={plants} />
                  <p className="text-sm text-muted-foreground">
                    They receive an email with a link to create their own
                    password. Without an email address you get a link to pass on
                    yourself.
                  </p>
                </>
              )}
            </AdminForm>
          )}
        </Card>
      )}
      {e && (
        <>
          <Access
            globalAccess={globalAccess}
            shared={shared}
            key={e.memberships.map((m) => m.id).join()}
            employee={e}
            plants={plants}
          />
          <History
            events={e.affected}
            page={filters.log}
            path={path + "?id=" + e.id}
          />
        </>
      )}
    </>
  );
}
