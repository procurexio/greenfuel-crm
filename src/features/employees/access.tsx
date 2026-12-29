import { roleNames as roles } from "@/config/roles";
import { AdminForm } from "@/features/admin/components/form";
import { Card } from "@/components/ui/card";
import { saveEmployee } from "@/app/administration/employees/actions";
import { PasswordLink } from "../passwords/link";
import { AppInvite } from "../releases/invite";
import { awaitingFirstPassword } from "../passwords/schemas";
import { progress } from "../onboarding/service";
import { Progress } from "../onboarding/view";
import { stamp } from "@/lib/time";
import type { employees } from "./service";
export type Records = Awaited<ReturnType<typeof employees>>;
type Employee = NonNullable<Records["employee"]>;
export function RoleFields({
  plants,
  globalAccess,
  current,
}: {
  current?: Employee["memberships"][number];
  globalAccess: boolean;
  plants: Records["plants"];
}) {
  return (
    <div className="grid min-w-0 gap-4 sm:grid-cols-2">
      <label>
        Role
        <select name="role" required defaultValue={current?.role ?? ""}>
          <option value="" disabled>
            Select role
          </option>
          {Object.entries(roles)
            .filter(
              ([key]) =>
                key !== "APPLICATION_ADMIN" &&
                key !== "DEVELOPER" &&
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
        <select
          name="plantId"
          required
          defaultValue={
            current?.plantId ?? (plants.length === 1 ? plants[0].id : "")
          }
        >
          <option value="" disabled>
            Select active plant
          </option>
          {plants.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.code})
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
}: {
  id: string;
  kind: string;
  label: string;
  description: string;
}) {
  return (
    <AdminForm
      action={saveEmployee}
      label={label}
      confirm={description}
      tone="secondary"
    >
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
    </AdminForm>
  );
}
export function Access({
  employee: e,
  globalAccess,
  plants,
}: {
  employee: Employee;
  globalAccess: boolean;
  plants: Records["plants"];
}) {
  const role = e.memberships.at(0);
  const waiting = awaitingFirstPassword(e.passwordLinks);
  return (
    <>
      {e.active && (
        <Card className="min-w-0 gap-4 px-5">
          <h2 className="text-lg font-semibold">Getting started</h2>
          <Progress steps={progress(e)} />
        </Card>
      )}
      <Card className="min-w-0 gap-4 px-5">
        <h2 className="text-lg font-semibold">Role and plant</h2>
        {!e.email && e.memberships.some((m) => m.role === "FIELD_ENGINEER") && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
            Assignment email is unavailable until a valid email address is
            saved.
          </p>
        )}
        {role && (
          <p>
            <strong>{roles[role.role]}</strong> at {role.plant?.name} (
            {role.plant?.code})
          </p>
        )}
        {e.active && plants.length > 0 && (
          <AdminForm
            action={saveEmployee}
            label="Change role"
            tone="secondary"
            confirm="The new role replaces the current one and signs them out. Continue?"
          >
            <input type="hidden" name="kind" value="role" />
            <input type="hidden" name="id" value={e.id} />
            <RoleFields
              globalAccess={globalAccess}
              plants={plants}
              current={role}
            />
          </AdminForm>
        )}
      </Card>
      {e.active && (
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
      {e.active && (
        <Card className="gap-3 px-5" id="app">
          <h2 className="text-lg font-semibold">Mobile app</h2>
          <p className="text-sm text-muted-foreground">
            A personal link to the installation page. It works for 7 days, and a
            new one ends the one before.
          </p>
          <AppInvite id={e.id} email={e.email} />
        </Card>
      )}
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
                : "Allow sign-in with the same role?"
            }
          />
          {e.active && (
            <Control
              id={e.id}
              kind="revoke"
              label="Sign out everywhere"
              description="Sign out this employee on every device?"
            />
          )}
        </div>
      </Card>
    </>
  );
}
