import { names, type Action } from "../repairs/schemas";
import type { Timeline, productHistory } from "./repository";
import { labels, pending } from "./schemas";
export function day(date: Date) {
  return date.toISOString().slice(0, 10);
}
export function planned(v: Timeline[number]) {
  return [day(v.plannedDate), v.plannedTime].filter(Boolean).join(" ");
}
export function VisitHistory({
  events,
  registered,
  reported,
}: {
  events: (Timeline[number] & { registry?: string | null })[];
  registered: string | null;
  reported: string | null;
}) {
  return (
    <section className="grid min-w-0 gap-3 border-t pt-4">
      <h3 className="font-semibold">Visits and serial observations</h3>
      <p className="whitespace-pre-wrap">
        Reported · {reported || "Unknown"}
        <br />
        Registered · {registered || "No linked unit"}
      </p>
      {events.some((v) => pending.includes(v.verification ?? "")) && (
        <p className="rounded-lg bg-amber-50 p-3 text-amber-950">
          Pending verification · Plant Admin review required. The product link
          is unchanged.
        </p>
      )}
      {!events.length && <p>No visits scheduled.</p>}
      {events.map((v) => (
        <article
          key={v.id}
          className="grid min-w-0 gap-2 border-l-2 border-primary pl-3 text-sm"
        >
          <strong>
            {v.outcome
              ? labels[v.outcome]
              : v.kind === "reschedule"
                ? "Visit rescheduled"
                : "Visit scheduled"}{" "}
            · {planned(v)}
          </strong>
          <p>
            {v.assignment.engineer.displayName} · {v.recordedAt.toISOString()}
          </p>
          {v.actualDate && (
            <p>
              Attempted {day(v.actualDate)} · Customer{" "}
              {v.available ? "available" : "unavailable"} ·{" "}
              {v.inspected ? "Inspected" : "No inspection"}
            </p>
          )}
          {v.verification && (
            <p className="whitespace-pre-wrap font-semibold">
              Observed · {v.observedSerial || "Unavailable"} · {v.verification}{" "}
              {v.registry}
            </p>
          )}
          {Object.entries({
            Reason: v.reason,
            Condition: v.condition,
            Problem: v.problem,
            Findings: v.findings,
            Repair: v.repair,
            Resolution: v.resolution,
            Remarks: v.remarks,
            "Follow-up": v.followUp && day(v.followUp),
          }).map(
            ([label, value]) =>
              value && (
                <p key={label} className="whitespace-pre-wrap">
                  <strong>{label}</strong> · {value}
                </p>
              ),
          )}
        </article>
      ))}
    </section>
  );
}
export function PreviousService({
  cases,
}: {
  cases: Awaited<ReturnType<typeof productHistory>>;
}) {
  if (!cases.length) return null;
  return (
    <details>
      <summary className="cursor-pointer py-3 font-semibold">
        Previous product service
      </summary>
      {cases.map((c) => (
        <section className="space-y-2 border-t py-3" key={c.reference}>
          <strong>
            {c.reference} · {c.issue}
          </strong>
          {c.previous && <p>Repeat of {c.previous}</p>}
          {c.closures.map((e, i) => (
            <p key={i}>
              {e.reopened ? "Reopened" : "Closed"} ·{" "}
              {e.recordedAt.toISOString()}
            </p>
          ))}
          {c.visits.map((v) => (
            <p key={v.version}>
              {[
                v.actualDate && day(v.actualDate),
                v.outcome && labels[v.outcome],
                v.observedSerial,
                v.verification,
                v.problem,
                v.findings,
                v.repair,
                v.resolution,
                v.remarks,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          ))}
          {c.returns.map((r, index) => (
            <div key={index} className="grid gap-1">
              <strong>
                RTP · {r.status} · {r.references.join(" · ")}
              </strong>
              {r.challan && (
                <p>
                  DC {r.challan.number} · {r.challan.plantName}{" "}
                  {r.challan.plan?.dispatch && (
                    <>
                      {" "}
                      · {r.challan.plan.courier} · {r.challan.plan.tracking} ·{" "}
                      {r.challan.plan.dispatch.dispatchedAt.toISOString()} ·
                      {r.challan.plan.dispatch.delivery
                        ? "Delivered " +
                          day(r.challan.plan.dispatch.delivery.delivered)
                        : "Pending delivery"}
                    </>
                  )}
                </p>
              )}
              {r.repairs.map((e, i) => (
                <p key={i}>
                  {day(e.date)} · {names[e.kind as Action]} · {e.summary}
                </p>
              ))}
            </div>
          ))}
        </section>
      ))}
    </details>
  );
}
