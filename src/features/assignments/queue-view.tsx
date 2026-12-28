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
import { Empty, Facts, Fold, Panel } from "@/components/ui/panel";
import { Pager, SearchBar } from "@/components/ui/list";
import { CaseRoom } from "../cases/room";
import { Papers } from "../print/links";
import { CaseHeader } from "../journey/case-header";
import { NextPanel } from "../journey/progress";
import { Task } from "../journey/board";
import { stamp } from "@/lib/time";
import type { queue } from "./queue";
type Data = Awaited<ReturnType<typeof queue>>;
const path = "/my-complaints";
function Case({
  row: r,
  visits,
  now,
  today,
}: Pick<Data, "now" | "today"> & {
  row: Data["rows"][number];
  visits: NonNullable<Data["visits"]>;
}) {
  const latest = visits.history[0];
  const context = {
    id: r.id,
    version: visits.version,
    assignmentId: visits.assignmentId,
  };
  const { step } = r.work;
  const mine = step?.owner === "Engineer";
  const rejected =
    r.status === "FOLLOW_UP" && visits.requests[0]?.status === "REJECTED"
      ? visits.requests[0]
      : null;
  return (
    <>
      <CaseHeader
        work={r.work}
        now={now}
        back={{ href: path, title: "My complaints" }}
        closed={r.closures[0]}
        approved={visits.requests.some((q) => q.status === "APPROVED")}
      />
      <NextPanel
        step={step}
        mine={mine}
        note={
          rejected && (
            <p className="text-sm">
              <strong>Plant repair was not approved.</strong>{" "}
              {rejected.decisionNotes}
            </p>
          )
        }
      >
        {mine && canSchedule(r.status) && (
          <Schedule
            reschedule={false}
            context={context}
            today={today}
            date={
              latest?.followUp && day(latest.followUp) >= today
                ? day(latest.followUp)
                : undefined
            }
          />
        )}
        {r.status === "VISIT_SCHEDULED" && latest && (
          <>
            <p>
              Visit booked for <strong>{planned(latest)}</strong>
            </p>
            <Report
              context={context}
              issue={r.issue}
              today={today}
              expected={visits.registered ?? r.serial}
              inspectionOnly={visits.inspectionOnly}
            />
          </>
        )}
        {r.status === "RTP_RECOMMENDED" && (
          <EngineerRtp context={context} visit={latest} />
        )}
      </NextPanel>
      {r.status === "VISIT_SCHEDULED" && latest && (
        <Fold title="Change the visit date">
          <Schedule
            reschedule
            context={context}
            date={day(latest.plannedDate)}
            time={latest.plannedTime}
          />
        </Fold>
      )}
      <Panel
        title="Customer and problem"
        aside={
          r.detail?.phone && (
            <a
              className="secondary"
              href={"tel:" + r.detail.phone.replace(/[^\d+]/g, "")}
            >
              Call {r.detail.phone}
            </a>
          )
        }
      >
        <Facts
          data={{
            Address: r.location,
            Email: r.detail?.email,
            Problem: r.issue,
            Description:
              r.detail?.description === r.issue ? null : r.detail?.description,
            Product: r.model,
            "Serial number": r.serial || "Not known yet",
          }}
        />
      </Panel>
      <CaseRoom room={visits.room} />
      <Papers id={r.id} kinds={["job"]} />
      <Fold title="Visit history" note={visits.history.length || "None yet"}>
        <VisitHistory events={visits.history} />
      </Fold>
      {visits.previous.length > 0 && (
        <Fold
          title="Earlier service on this product"
          note={visits.previous.length}
        >
          <PreviousService cases={visits.previous} />
        </Fold>
      )}
      <p className="hint">Assigned to you on {stamp(r.assignedAt)}</p>
    </>
  );
}
export function QueueView({
  visits,
  rows,
  id,
  q,
  page,
  now,
  today,
  status,
  more,
}: Data) {
  if (id && (!rows.length || !visits)) notFound();
  if (id && visits)
    return <Case row={rows[0]} visits={visits} now={now} today={today} />;
  const link = (page: number) =>
    path + "?" + new URLSearchParams({ q, status, page: String(page) });
  return (
    <>
      <SearchBar
        path={path}
        q={q}
        placeholder="Customer, reference, model or serial"
      >
        <label className="sm:w-60">
          Stage
          <select defaultValue={status} name="status">
            <option value="">All open cases</option>
            {assignedStates.map((s) => (
              <option key={s} value={s}>
                {labels[s]}
              </option>
            ))}
          </select>
        </label>
      </SearchBar>
      {rows.length ? (
        <ul className="min-w-0 divide-y rounded-2xl border bg-card">
          {rows.map((r) => (
            <Task
              key={r.id}
              item={r.work}
              owner="Engineer"
              now={now}
              today={today}
              mine={r.work.step?.owner === "Engineer"}
            />
          ))}
        </ul>
      ) : (
        <Empty title="No cases here">
          {q || status ? (
            <Link className="text-primary underline" href={path}>
              Show all my open cases
            </Link>
          ) : (
            "Cases appear when the Plant Admin assigns them to you."
          )}
        </Empty>
      )}
      <Pager page={page} more={more} link={link} />
    </>
  );
}
