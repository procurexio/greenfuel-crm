import { Paged } from "@/components/ui/paged";
import { names, type Action } from "../repairs/schemas";
import type { Timeline as Visits, productHistory } from "./repository";
import { labels } from "./schemas";
import { Facts, Timeline } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { dateLabel, stamp } from "@/lib/time";
export function day(date: Date) {
  return date.toISOString().slice(0, 10);
}
export function planned(v: Visits[number]) {
  return [dateLabel(v.plannedDate), v.plannedTime].filter(Boolean).join(", ");
}
const checks: Record<string, string> = {
  Matched: "Serial matches our record",
  Mismatch: "Serial is different from our record",
  Unavailable: "Serial could not be read",
  "Reported match": "Serial matches what was reported",
  "Previously unknown": "First reading of this serial",
};
export function VisitHistory({
  events,
}: {
  events: (Visits[number] & { registry?: string | null })[];
}) {
  return (
    <Timeline
      events={events.map((v) => ({
        key: v.id,
        at: v.recordedAt,
        when: stamp(v.recordedAt),
        by: v.assignment.engineer.displayName,
        title: v.outcome
          ? labels[v.outcome]
          : (v.kind === "reschedule"
              ? "Visit moved to "
              : "Visit booked for ") + planned(v),
        body: (
          <div className="mt-2 grid gap-3">
            {v.verification && (
              <p className="flex flex-wrap items-center gap-2">
                <strong>{v.observedSerial || "No serial read"}</strong>
                <Badge tone={v.verification === "Matched" ? "good" : "warn"}>
                  {checks[v.verification] ?? v.verification}
                </Badge>
              </p>
            )}
            <Facts
              data={{
                "Visited on": v.actualDate && dateLabel(v.actualDate),
                Reason: v.reason,
                Condition: v.condition,
                Findings: v.findings,
                "Work done": v.repair,
                Result: v.resolution,
                Remarks: v.remarks,
                "Next visit": v.followUp && dateLabel(v.followUp),
              }}
            />
          </div>
        ),
      }))}
    />
  );
}
export function PreviousService({
  cases,
}: {
  cases: Awaited<ReturnType<typeof productHistory>>;
}) {
  return (
    <Paged as="div" label="Earlier service" size={5} className="grid gap-4">
      {cases.map((c) => (
        <section
          className="grid gap-2 border-t pt-4 text-sm first:border-0 first:pt-0"
          key={c.reference}
        >
          <strong className="text-base">{c.issue}</strong>
          <p className="text-muted-foreground">
            {c.reference}
            {c.previous && " · repeat of " + c.previous}
            {c.closures
              .slice(-1)
              .map(
                (e) =>
                  (e.reopened ? " · reopened " : " · closed ") +
                  stamp(e.recordedAt),
              )}
          </p>
          <ul className="grid gap-2">
            {c.visits.map((v) => (
              <li key={v.version}>
                <span className="font-medium">
                  {v.actualDate && dateLabel(v.actualDate)}:{" "}
                  {v.outcome && labels[v.outcome]}
                </span>
                <br />
                {[v.findings, v.repair, v.resolution, v.remarks]
                  .filter(Boolean)
                  .join(". ")}
              </li>
            ))}
            {c.returns.flatMap((r, index) => [
              ...r.repairs.map((e, i) => (
                <li key={index + "-" + i}>
                  <span className="font-medium">
                    {dateLabel(e.date)}: {names[e.kind as Action]}
                  </span>
                  <br />
                  {e.summary}
                </li>
              )),
              r.challan?.plan?.dispatch && (
                <li key={index + "-sent"}>
                  <span className="font-medium">
                    Sent on {stamp(r.challan.plan.dispatch.dispatchedAt)}
                  </span>
                  <br />
                  {r.challan.plan.courier}, {r.challan.plan.tracking}
                </li>
              ),
            ])}
          </ul>
        </section>
      ))}
    </Paged>
  );
}
