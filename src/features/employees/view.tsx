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
}: Records) {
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
          {e && e.assignedJobs.length > 0 && (
            <section className="grid gap-2 rounded-lg bg-amber-50 p-4">
              <strong>Outstanding complaints</strong>
              <p>
                A Plant Admin must transfer these before removing the relevant
                engineer access.
              </p>
              {e.assignedJobs.map(({ complaint: c }) => (
                <Link
                  key={c.id}
                  className="text-primary underline"
                  href={"/complaints?id=" + c.id}
                >
                  {c.reference} · {c.plant.name}
                </Link>
              ))}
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
              label={e ? "Save profile" : "Create employee"}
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
                    The employee can sign in with this email or their login ID.
                  </span>
                </label>
              </div>
              {!e && (
                <>
                  <RoleFields globalAccess={globalAccess} plants={plants} />
                  <p className="text-sm text-muted-foreground">
                    Provide an email for assignment notifications. Set a unique
                    password of at least 15 characters and share it privately.
                    No email will be sent.
                  </p>
                  <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                    {["password", "repeat"].map((name, i) => (
                      <label key={name}>
                        {i ? "Confirm password" : "Initial password"}
                        <input
                          type="password"
                          name={name}
                          minLength={15}
                          maxLength={256}
                          required
                          autoComplete="new-password"
                        />
                      </label>
                    ))}
                  </div>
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
          <History events={e.affected} />
        </>
      )}
    </>
  );
}
