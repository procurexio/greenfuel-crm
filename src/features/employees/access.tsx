import { Paged } from "@/components/ui/paged";
import { roleNames as roles } from "@/config/roles";
import { AdminForm } from "@/features/admin/components/form";
import { Card } from "@/components/ui/card";
import { saveEmployee } from "@/app/administration/employees/actions";
import { PasswordLink } from "../passwords/link";
import { awaitingFirstPassword } from "../passwords/schemas";
import { stamp } from "@/lib/time";
import type { employees } from "./service";
export type Records = Awaited<ReturnType<typeof employees>>;
type Employee = NonNullable<Records["employee"]>;
export function RoleFields({
  plants,
  globalAccess,
}: {
  globalAccess: boolean;
  plants: Records["plants"];
}) {
  return (
    <div className="grid min-w-0 gap-4 sm:grid-cols-2">
      <label>
        Role
        <select name="role" required defaultValue="">
          <option value="" disabled>
            Select role
          </option>
          {Object.entries(roles)
            .filter(
              ([key]) =>
                key !== "APPLICATION_ADMIN" &&
                (globalAccess || key !== "PLANT_ADMIN"),
            )
            .map(([key, title]) => (
              <option key={key} value={key}>
                {title}
              </option>
            ))}
        </select>
      </label>
      <label>
        Plant
        <select name="plantId" required defaultValue="">
          <option value="" disabled>
            Select active plant
          </option>
          {plants.map((p) => (
            <option key={p.id} value={p.id}>
              {p.code} · {p.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
function Control({
  id,
  kind,
  label,
  description,
  membershipId,
}: {
  id: string;
  kind: string;
  label: string;
  description: string;
  membershipId?: string;
}) {
  return (
    <AdminForm action={saveEmployee} label={label} confirm={description}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      {membershipId && (
        <input type="hidden" name="membershipId" value={membershipId} />
      )}
    </AdminForm>
  );
}
export function Access({
  employee: e,
  globalAccess,
  shared,
  plants,
}: {
  employee: Employee;
  shared: boolean;
  globalAccess: boolean;
  plants: Records["plants"];
}) {
  const global = e.memberships.some((m) => m.role === "APPLICATION_ADMIN");
  const waiting = awaitingFirstPassword(e.passwordLinks);
  return (
    <>
      <Card className="min-w-0 gap-4 px-5">
        <h2 className="text-lg font-semibold">Roles and plants</h2>
        {!e.email && e.memberships.some((m) => m.role === "FIELD_ENGINEER") && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
            Assignment email is unavailable until a valid email address is
            saved.
          </p>
        )}
        <Paged as="div" label="Roles" className="grid gap-4">
          {e.memberships.map((m) => (
            <div
              className="flex flex-wrap items-center justify-between gap-3 border-b pb-4"
              key={m.id}
            >
              <div>
                <strong>{roles[m.role]}</strong>
                <p className="text-sm text-muted-foreground">
                  {m.plant ? m.plant.code + " · " + m.plant.name : "Global"}
                </p>
              </div>
              {!global && e._count.memberships > 1 && (
                <Control
                  id={e.id}
                  membershipId={m.id}
                  kind="end"
                  label="End role"
                  description={
                    "End " +
                    roles[m.role] +
                    " at " +
                    m.plant?.code +
                    " and sign out this employee?"
                  }
                />
              )}
            </div>
          ))}
        </Paged>
        {!global && e.active && plants.length > 0 && (
          <AdminForm
            action={saveEmployee}
            label="Add role"
            confirm="Grant the selected plant access and sign out this employee?"
          >
            <input type="hidden" name="kind" value="grant" />
            <input type="hidden" name="id" value={e.id} />
            <RoleFields globalAccess={globalAccess} plants={plants} />
          </AdminForm>
        )}
      </Card>
      {!global && !shared && e.active && (
        <Card className="gap-3 px-5" id="password">
          <h2 className="text-lg font-semibold">Password</h2>
          <p className="text-sm text-muted-foreground">
            {waiting
              ? "Invited " +
                stamp(e.passwordLinks[0].createdAt) +
                ". They have not chosen a password yet, so they cannot sign in."
              : "Only the employee knows it. If they forget it, send a link to choose a new one. The current password works until then."}
          </p>
          <PasswordLink id={e.id} email={e.email} waiting={waiting} />
        </Card>
      )}
      {!global && !shared && (
        <Card className="px-5">
          <h2 className="text-lg font-semibold">Account access</h2>
          <div className="flex flex-wrap gap-4">
            <Control
              key={String(e.active)}
              id={e.id}
              kind={e.active ? "deactivate" : "activate"}
              label={e.active ? "Deactivate employee" : "Activate employee"}
              description={
                e.active
                  ? "Block sign-in and revoke all sessions?"
                  : "Allow sign-in with the existing plant roles?"
              }
            />
            {e.active && (
              <Control
                id={e.id}
                kind="revoke"
                label="Revoke sessions"
                description="Sign out this employee on every device?"
              />
            )}
          </div>
        </Card>
      )}
    </>
  );
}
