import Link from "next/link";
import { notFound } from "next/navigation";
import { Paged } from "@/components/ui/paged";
import { Card } from "@/components/ui/card";
import { Facts, Notice } from "@/components/ui/panel";
import { roleNames as roles } from "@/config/roles";
import {
  Directory,
  History,
  Status,
} from "@/features/admin/components/directory";
import { AdminForm } from "@/features/admin/components/form";
import { saveEmployee } from "@/app/administration/employees/actions";
import { accountState } from "../onboarding/service";
import { mailReasons } from "../passwords/schemas";
import { Access, type Records } from "./access";
import { NewEmployee } from "./new";
const path = "/administration/employees";
type Row = Records["rows"][number];
function Person({ row: m }: { row: Row }) {
  const { user: u } = m;
  const state = accountState(u);
  return (
    <li>
      <Link
        href={path + "?id=" + u.id}
        className="grid gap-x-5 gap-y-1 px-5 py-3.5 text-sm hover:bg-muted sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1.5fr)_9rem_auto] sm:items-center"
      >
        <span className="min-w-0">
          <strong className="block text-base">{u.displayName}</strong>
          <span className="text-muted-foreground">{u.loginKey}</span>
        </span>
        <span className="min-w-0 wrap-anywhere">
          {u.email ?? (
            <span className="text-muted-foreground">No email address</span>
          )}
        </span>
        <span
          className={
            u.active && state === "Invitation expired"
              ? "font-medium text-amber-900"
              : "text-muted-foreground"
          }
        >
          {state}
        </span>
        <span>
          <Status active={u.active} />
        </span>
      </Link>
    </li>
  );
}
// One heading for each plant, and below it one for each role.
function Groups({ rows }: { rows: Row[] }) {
  return rows.map((m, i) => {
    const before = rows[i - 1];
    const plant = m.plantId !== before?.plantId;
    return [
      plant && (
        <li
          key={m.id + "-plant"}
          className="flex flex-wrap items-baseline gap-x-3 bg-brand px-5 py-3 text-white"
        >
          <h3 className="font-semibold">{m.plant?.name ?? "Head office"}</h3>
          {m.plant && (
            <span className="text-sm text-white/80">
              {m.plant.code}
              {m.plant.active ? "" : ", inactive plant"}
            </span>
          )}
        </li>
      ),
      (plant || m.role !== before?.role) && (
        <li
          key={m.id + "-role"}
          className="bg-tint px-5 py-2 text-sm font-semibold text-brand"
        >
          {roles[m.role]}
        </li>
      ),
      <Person key={m.id} row={m} />,
    ];
  });
}
export function EmployeeView({
  employee: e,
  globalAccess,
  plants,
  places,
  filters,
  rows,
  office,
  count,
  invited,
}: Records & { invited?: string }) {
  if (filters.id && !e) notFound();
  if (!e) {
    const bare = places.filter((p) => !p.admins);
    return (
      <>
        {globalAccess && bare.length > 0 && (
          <Notice>
            No Plant Admin at {bare.map((p) => p.name).join(", ")}. Nobody can
            register, assign or close complaints there.
          </Notice>
        )}
        {places.length > 1 && (
          <nav aria-label="Plants" className="flex flex-wrap gap-2">
            {[{ id: "", name: "All plants", people: null }, ...places].map(
              (p) => (
                <Link
                  key={p.id}
                  href={path + (p.id ? "?plantId=" + p.id : "")}
                  aria-current={
                    (filters.plantId ?? "") === p.id ? "page" : undefined
                  }
                  className="flex min-h-11 items-center gap-2 rounded-full border bg-card px-4 text-sm font-medium hover:border-primary aria-[current=page]:border-brand aria-[current=page]:bg-brand aria-[current=page]:text-white"
                >
                  {p.name}
                  {p.people !== null && (
                    <span className="tabular-nums opacity-75">{p.people}</span>
                  )}
                </Link>
              ),
            )}
          </nav>
        )}
        <Directory
          path={path}
          title="Employee"
          count={count}
          filters={filters}
          form={{
            title: "Add employee",
            content: (
              <NewEmployee plants={plants} globalAccess={globalAccess} />
            ),
          }}
          controls={
            <>
              {filters.plantId && (
                <input type="hidden" name="plantId" value={filters.plantId} />
              )}
              <label>
                Role
                <select name="role" defaultValue={filters.role}>
                  <option value="">All roles</option>
                  {Object.entries(roles)
                    .filter(
                      ([role]) =>
                        globalAccess ||
                        !(role.endsWith("_ADMIN") || role === "DEVELOPER"),
                    )
                    .map(([key, title]) => (
                      <option key={key} value={key}>
                        {title}
                      </option>
                    ))}
                </select>
              </label>
            </>
          }
        >
          <Groups rows={[...office, ...rows]} />
        </Directory>
      </>
    );
  }
  const global = e.memberships.some((m) => !m.plantId);
  return (
    <>
      <Link className="text-sm font-medium text-primary" href={path}>
        ← All employees
      </Link>
      <Card className="min-w-0 px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-2xl font-semibold">{e.displayName}</h2>
          <Status active={e.active} />
        </div>
        {invited === "sent" && (
          <p role="status" className="rounded-xl bg-tint p-4 text-sm">
            Added. An invitation was sent to {e.email}.
          </p>
        )}
        {invited && Object.hasOwn(mailReasons, invited) && (
          <p
            role="status"
            className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
          >
            Added. {mailReasons[invited as keyof typeof mailReasons]} Use “Get a
            link to share” under Password and pass it on.
          </p>
        )}
        {e.assignedJobs.length > 0 && (
          <section className="grid gap-2 rounded-lg bg-amber-50 p-4">
            <strong>Outstanding complaints</strong>
            <p>
              A Plant Admin must transfer these before this engineer changes
              role or leaves.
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
        {global ? (
          <>
            <Facts
              data={{ "Login ID": e.loginKey, Email: e.email ?? "None" }}
            />
            <p className="hint">
              This account signs in with a code sent to its email address. For
              safety, its login ID, email, password and role are changed only on
              the server, never here.
            </p>
          </>
        ) : (
          <AdminForm key={e.id} label="Save profile" action={saveEmployee}>
            <input type="hidden" name="kind" value="edit" />
            <input type="hidden" name="id" value={e.id} />
            <div className="grid min-w-0 gap-4 sm:grid-cols-2">
              <label>
                Name
                <input
                  name="displayName"
                  defaultValue={e.displayName}
                  maxLength={150}
                  required
                />
              </label>
              <label>
                Login ID
                <input
                  name="loginKey"
                  readOnly={!globalAccess}
                  autoCapitalize="none"
                  maxLength={128}
                  required
                  defaultValue={e.loginKey}
                />
              </label>
              <label className="sm:col-span-2">
                Email address
                <input
                  type="email"
                  name="email"
                  maxLength={254}
                  defaultValue={e.email ?? ""}
                />
                <span className="hint">
                  Used for invitations, case emails and signing in. Changing it
                  signs them out, cancels open password links and tells the old
                  address.
                </span>
              </label>
            </div>
          </AdminForm>
        )}
      </Card>
      {!global && (
        <Access
          globalAccess={globalAccess}
          key={e.memberships.map((m) => m.id).join()}
          employee={e}
          plants={plants}
        />
      )}
      <History
        events={e.affected}
        page={filters.log}
        path={path + "?id=" + e.id}
      />
    </>
  );
}
