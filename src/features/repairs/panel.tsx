import type { returns } from "../plant-receipts/repository";
import { AdminForm } from "../admin/components/form";
import { saveRepair } from "@/app/incoming/actions";
import { ActionPicker } from "@/components/ui/action-picker";
import { Facts, Timeline } from "@/components/ui/panel";
import { dateLabel, stamp } from "@/lib/time";
import { names, transitions, type Action } from "./schemas";
import { forms, order, type Field } from "./forms";
function inputs(fields: Field[]) {
  return fields.map(([name, label, required]) => {
    const wide = !["quantity", "unit", "code", "expected", "part"].includes(
      name,
    );
    return (
      <label key={name} className={wide ? "sm:col-span-2" : ""}>
        {label}
        {name === "quantity" ? (
          <input
            name={name}
            type="number"
            min="0.0001"
            step="0.0001"
            defaultValue={1}
            required
          />
        ) : name === "expected" ? (
          <input type="date" name={name} />
        ) : wide ? (
          <textarea
            name={name}
            required={!!required}
            maxLength={2000}
            rows={2}
          />
        ) : (
          <input name={name} required={!!required} maxLength={2000} />
        )}
      </label>
    );
  });
}
const labels: Record<string, string> = {
  condition: "Condition",
  fault: "Fault",
  cause: "Cause",
  findings: "Findings",
  recommendation: "Recommended repair",
  requiredParts: "Parts expected",
  work: "Work done",
  components: "Components",
  changes: "Changes",
  observations: "Observations",
  part: "Part",
  code: "Part code",
  reason: "Reason",
  expected: "Expected",
  removed: "Removed",
  result: "Result",
  checks: "Tests",
  remarks: "Remarks",
};
type Data = Awaited<ReturnType<typeof returns>>;
export function RepairActions({
  history,
  staff,
  id,
  version,
  status,
  today,
  me,
}: {
  history: Data["history"];
  staff: Data["brc"];
  id: string;
  version: number;
  status: string;
  today: string;
  me: string;
}) {
  const begun = history.find((e) => e.kind === "start")?.version ?? 0;
  const started =
    begun > (history.find((e) => e.kind === "complete")?.version ?? 0);
  const parts = history.filter((e) => e.kind === "part" && e.version > begun);
  const actions = (Object.keys(transitions(status, started)) as Action[]).sort(
    (a, b) => order.indexOf(a) - order.indexOf(b),
  );
  return (
    <ActionPicker
      ask={status === "QC_PENDING"}
      label={
        status === "QC_PENDING"
          ? "Result of the quality check"
          : "What do you want to record?"
      }
      options={actions.map((kind) => {
        const { title, help, button, fields } = forms[kind];
        return {
          key: kind,
          title:
            kind === "start" && status === "REWORK"
              ? "Start the rework"
              : kind === "start" && status === "QC_PASSED"
                ? "Reopen the repair"
                : title,
          help,
          content: (
            <AdminForm action={saveRepair} label={button}>
              <input type="hidden" name="requestId" value={id} />
              <input type="hidden" name="version" value={version} />
              <input type="hidden" name="kind" value={kind} />
              {kind === "complete" && (
                <>
                  <input
                    type="hidden"
                    name="usage"
                    value={parts.length ? "recorded" : "none"}
                  />
                  <p className="rounded-xl bg-tint p-3 text-sm">
                    {parts.length
                      ? "Parts recorded for this repair: " +
                        parts
                          .map(
                            (p) => (p.details as Record<string, string>).part,
                          )
                          .join(", ") +
                        "."
                      : "No parts are recorded for this repair. If you used any, add them first with “Add a part used”."}
                  </p>
                </>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <label>
                  Date
                  <input
                    name="actual"
                    type="date"
                    required
                    defaultValue={today}
                    max={today}
                  />
                </label>
                <label>
                  {kind === "pass" || kind === "fail"
                    ? "Checked by"
                    : "Technician"}
                  <select name="performerId" required defaultValue={me}>
                    <option value="">Select employee</option>
                    {staff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.displayName}
                      </option>
                    ))}
                  </select>
                </label>
                {inputs(fields.filter((f) => f[2]))}
              </div>
              {fields.some((f) => !f[2]) && (
                <details>
                  <summary className="inline-flex min-h-11 items-center text-sm font-semibold text-primary">
                    Add more detail (optional)
                  </summary>
                  <div className="mt-2 grid gap-4 sm:grid-cols-2">
                    {inputs(fields.filter((f) => !f[2]))}
                  </div>
                </details>
              )}
            </AdminForm>
          ),
        };
      })}
    />
  );
}
export function RepairHistory({ history }: { history: Data["history"] }) {
  return (
    <Timeline
      events={history.map((e) => {
        const details = e.details as Record<string, string>;
        return {
          key: e.id,
          at: e.recordedAt,
          when: stamp(e.recordedAt),
          by: e.performer.displayName,
          title: names[e.kind as Action],
          body: (
            <div className="mt-2">
              <Facts
                data={{
                  ...(e.quantity && {
                    [e.kind === "wait" ? "Quantity needed" : "Quantity used"]:
                      e.quantity.toString() +
                      (details.unit ? " " + details.unit : ""),
                  }),
                  ...Object.fromEntries(
                    Object.entries(details)
                      .filter(([k]) => labels[k])
                      .map(([k, v]) => [
                        labels[k],
                        k === "expected" && v ? dateLabel(v) : v,
                      ]),
                  ),
                }}
              />
            </div>
          ),
        };
      })}
    />
  );
}
