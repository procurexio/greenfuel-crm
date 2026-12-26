import { AdminForm } from "../admin/components/form";
import { save } from "@/app/complaints/actions";
import type { Listing } from "../complaints/repository";
import { AssignDialog } from "./dialog";
export function AssignmentPanel({
  panel,
  global,
  id,
  version,
}: {
  panel: NonNullable<Listing["panel"]>;
  global: boolean;
  id: string;
  version: number;
}) {
  const current = panel.history.find((h) => !h.endedAt);
  const recover =
    current?.mail && ["SKIPPED", "FAILED"].includes(current.mail.status);
  return (
    <section className="grid gap-3 rounded-xl border bg-muted p-4">
      <h3 className="font-semibold">
        {current ? "Assigned to " + current.engineer.displayName : "Unassigned"}
      </h3>
      {!global && (
        <AssignDialog
          id={id}
          version={version}
          transfer={!!current}
          choices={panel.choices}
        />
      )}
      {current && <p>Email · {current.mail?.status ?? "No delivery record"}</p>}
      {recover && !global && (
        <AdminForm
          action={save}
          label="Retry notification"
          confirm="Queue delivery to the current employee email?"
        >
          <p className="text-amber-900">
            Delivery unavailable. Check the engineer’s email in Employees before
            retrying.
          </p>
          <input type="hidden" name="action" value="recover" />
          <input type="hidden" name="assignmentId" value={current.id} />
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="version" value={version} />
        </AdminForm>
      )}
      {current && (
        <details>
          <summary className="cursor-pointer font-semibold">
            Assignment history
          </summary>
          {panel.history.map((h) => (
            <div className="mt-3 border-t pt-3 text-sm" key={h.id}>
              <strong>{h.engineer.displayName}</strong> · by{" "}
              {h.dispatcher.displayName}
              <p>
                {h.assignedAt.toISOString()} —{" "}
                {h.endedAt?.toISOString() ?? "Current"}
              </p>
              <p>{h.reason}</p>
              <p>Email · {h.mail?.status ?? "Unavailable"}</p>
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
