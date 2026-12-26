import type { returns } from "../plant-receipts/repository";
import { AdminForm } from "../admin/components/form";
import { saveRepair } from "@/app/incoming/actions";
import { names, transitions, type Action } from "./schemas";
const fields: Record<Action, string[]> = {
  inspect: [],
  diagnose: [
    "condition",
    "fault",
    "cause",
    "findings",
    "recommendation",
    "requiredParts",
  ],
  start: [],
  work: ["work", "components", "changes", "observations"],
  wait: ["part", "quantity", "code", "unit", "reason", "expected"],
  resume: [],
  part: ["part", "quantity", "code", "unit", "removed", "reason"],
  complete: [
    "work",
    "components",
    "changes",
    "observations",
    "result",
    "usage",
  ],
  pass: ["observations", "checks", "result"],
  fail: ["observations", "checks", "result", "reason"],
  ready: [],
  review: ["findings", "reason"],
};
const labels: Record<string, string> = {
  condition: "Inspection condition",
  fault: "Actual fault",
  cause: "Probable cause",
  findings: "Findings",
  recommendation: "Recommended repair",
  requiredParts: "Estimated parts required",
  work: "Work performed",
  components: "Components repaired or replaced",
  changes: "Changes made",
  observations: "Observations",
  part: "Part name",
  quantity: "Quantity",
  code: "Part code",
  unit: "Unit of measurement",
  reason: "Reason",
  expected: "Expected availability",
  removed: "Component removed",
  result: "Result",
  checks: "Checks performed",
  remarks: "Remarks",
  usage: "Parts used in this cycle",
};
type Data = Awaited<ReturnType<typeof returns>>;
export function RepairPanel({
  history,
  staff,
  allowed,
  id,
  version,
  status,
  reference,
}: {
  history: Data["history"];
  staff: Data["brc"];
  allowed: boolean;
  id: string;
  version: number;
  status: string;
  reference: string;
}) {
  const started =
    (history.find((e) => e.kind === "start")?.version ?? 0) >
    (history.find((e) => e.kind === "complete")?.version ?? 0);
  const actions = Object.keys(transitions(status, started)) as Action[];
  return (
    <section className="grid min-w-0 gap-3 border-t pt-4">
      <h3 className="font-semibold">Repair job · {reference}</h3>
      {allowed &&
        actions.map((kind) => (
          <details className="rounded-lg border p-4" key={kind + version}>
            <summary className="cursor-pointer py-2 font-semibold text-primary">
              {names[kind]}
            </summary>
            <AdminForm
              action={saveRepair}
              label={names[kind]}
              confirm="Save this permanent repair entry?"
            >
              <input type="hidden" name="requestId" value={id} />
              <input type="hidden" name="version" value={version} />
              <input type="hidden" name="kind" value={kind} />
              <label>
                Activity date
                <input name="actual" type="date" required />
              </label>
              <label>
                Performed by
                <select name="performerId" required defaultValue="">
                  <option value="">Select BRC employee</option>
                  {staff.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.displayName}
                    </option>
                  ))}
                </select>
              </label>
              {[...fields[kind], "remarks"].map((k) => {
                const optional =
                  [
                    "code",
                    "unit",
                    "expected",
                    "removed",
                    "changes",
                    "components",
                    "requiredParts",
                  ].includes(k) ||
                  (k === "observations" &&
                    kind !== "pass" &&
                    kind !== "fail") ||
                  (k === "remarks" && kind !== "complete" && kind !== "ready");
                return (
                  <label key={k}>
                    {k === "reason" && kind === "fail"
                      ? "Failure reason"
                      : labels[k]}
                    {optional ? " (optional)" : ""}
                    {k === "usage" ? (
                      <select name={k} required defaultValue="">
                        <option value="">Confirm consumption</option>
                        <option value="none">No parts used</option>
                        <option value="recorded">Usage recorded</option>
                      </select>
                    ) : k === "quantity" ? (
                      <input
                        name={k}
                        type="number"
                        min="0.0001"
                        step="0.0001"
                        required
                      />
                    ) : k === "expected" ? (
                      <input type="date" name={k} />
                    ) : (
                      <textarea
                        name={k}
                        required={!optional}
                        maxLength={2000}
                        rows={2}
                      />
                    )}
                  </label>
                );
              })}
            </AdminForm>
          </details>
        ))}
      {history.map((e) => (
        <article
          key={e.id}
          className="grid gap-1 border-l-2 border-primary pl-4 text-sm"
        >
          <strong>
            {e.version} · {names[e.kind as Action]} ·{" "}
            {e.actual.toISOString().slice(0, 10)}
          </strong>
          <p>
            Performed by {e.performer.displayName} · Recorded by{" "}
            {e.actor.displayName} · {e.recordedAt.toISOString()}
          </p>
          {e.kind === "complete" && <p>Completion {e.id}</p>}
          {e.completionId && (
            <p>
              QC {e.id} · Completion {e.completionId}
            </p>
          )}
          {e.quantity && (
            <p>
              {e.kind === "wait" ? "Required" : "Consumed"} ·{" "}
              {e.quantity.toString()}
            </p>
          )}
          {Object.entries(e.details as Record<string, string>).map(
            ([k, v]) =>
              v && (
                <p key={k}>
                  {labels[k]} · {v}
                </p>
              ),
          )}
        </article>
      ))}
    </section>
  );
}
