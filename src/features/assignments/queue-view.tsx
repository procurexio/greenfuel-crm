import { delayed } from "../sla/clock";
import { EngineerRtp } from "../rtp/history";
import { assignedStates, labels, canSchedule } from "../field-visits/schemas";
import { Schedule, Report } from "../field-visits/forms";
import {
  VisitHistory,
  PreviousService,
  planned,
  day,
} from "../field-visits/history";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Age } from "../complaints/age";
import type { queue } from "./queue";
export function QueueView({
  visits,
  rows,
  id,
  q,
  page,
  now,
  status,
  more,
}: Awaited<ReturnType<typeof queue>>) {
  if (id && !rows.length) notFound();
  const latest = visits?.history[0];
  const context =
    visits && id
      ? { id, version: visits.version, assignmentId: visits.assignmentId }
      : null;
  const path = "/my-complaints";
  const link = (page: number) =>
    path + "?" + new URLSearchParams({ q, status, page: String(page) });
  return (
    <>
      {id ? (
        <Link href={path} className="text-primary">
          ← My Complaints
        </Link>
      ) : (
        <form className="grid gap-3 sm:grid-cols-3 sm:items-end">
          <label>
            Search my complaints
            <input
              name="q"
              defaultValue={q}
              placeholder="Reference, customer, serial or model"
            />
          </label>
          <label>
            Status
            <select defaultValue={status} name="status">
              <option value="">All current</option>
              {assignedStates.map((s) => (
                <option key={s} value={s}>
                  {labels[s]}
                </option>
              ))}
            </select>
          </label>
          <button className="secondary">Apply filters</button>
        </form>
      )}
      {!rows.length && <p>No current assignments match this view.</p>}
      {rows.map((r) => (
        <Card key={r.id} className="min-w-0 gap-2 px-4 wrap-anywhere">
          <div className="flex flex-wrap justify-between gap-2">
            <h2 className="font-semibold">{r.reference}</h2>
            {(canSchedule(r.status) || r.status === "VISIT_SCHEDULED") &&
              delayed(r.registeredAt, now) && (
                <strong>Delayed complaint · Review visit </strong>
              )}
            <Age
              now={now}
              at={r.registeredAt}
              closed={r.status === "CLOSED" ? r.closures[0] : undefined}
            />
          </div>
          <p className="text-sm text-muted-foreground">
            {labels[r.status]} · {r.assignedAt.toISOString()}
          </p>
          <strong>{r.customer}</strong>
          <p>{r.location}</p>
          <p>
            {r.model} · {r.serial || "Serial unknown"}
          </p>
          <p>{r.issue}</p>
          {r.detail ? (
            <>
              <p>
                {r.detail.phone} {r.detail.email}
              </p>
              <p>
                Reported model · {r.detail.reportedModel} ·{" "}
                {r.detail.identification}
              </p>
              <p className="whitespace-pre-wrap">{r.detail.description}</p>
              {context && visits && (
                <div className="grid min-w-0 gap-4" key={context.version}>
                  {visits.inspectionOnly && (
                    <p>
                      {latest?.observedSerial
                        ? "Waiting for Plant Admin serial verification."
                        : "Inspection only. Record the serial and select Further Visit Required."}
                    </p>
                  )}
                  {canSchedule(r.status) &&
                    !(visits.inspectionOnly && latest?.observedSerial) && (
                      <Schedule
                        reschedule={false}
                        context={context}
                        date={
                          latest?.followUp ? day(latest.followUp) : undefined
                        }
                      />
                    )}
                  {r.status === "VISIT_SCHEDULED" && latest && (
                    <>
                      <p className="font-semibold">
                        Scheduled · {planned(latest)}
                      </p>
                      <Report
                        context={context}
                        scheduled={planned(latest)}
                        issue={r.issue}
                        inspectionOnly={visits.inspectionOnly}
                      />
                      <Schedule
                        reschedule
                        context={context}
                        date={day(latest.plannedDate)}
                        time={latest.plannedTime}
                      />
                    </>
                  )}
                  {r.status === "RESOLVED_SITE" && (
                    <p>Site resolution recorded. Final closure pending.</p>
                  )}
                  <EngineerRtp
                    context={context}
                    requests={visits.requests}
                    visit={latest}
                    status={r.status}
                  />
                  <VisitHistory
                    events={visits.history}
                    registered={visits.registered}
                    reported={r.serial}
                  />
                  <PreviousService cases={visits.previous} />
                </div>
              )}
            </>
          ) : (
            <Link className="primary mt-2" href={path + "?id=" + r.id}>
              View complaint
            </Link>
          )}
        </Card>
      ))}
      {!id && (
        <div className="flex gap-3">
          {page > 1 && (
            <Link className="secondary" href={link(page - 1)}>
              Previous
            </Link>
          )}
          {more && (
            <Link className="secondary" href={link(page + 1)}>
              Next
            </Link>
          )}
        </div>
      )}
    </>
  );
}
