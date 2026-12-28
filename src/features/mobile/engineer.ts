import "server-only";
import { queue } from "../assignments/queue";
import { dashboard } from "../dashboards/service";
import { assignedStates, canSchedule, labels } from "../field-visits/schemas";
import { phases } from "../journey/steps";
import { Missing } from "@/lib/server/api";
import type { Action, Case, Listing } from "./contract";
import { dateLabel, facts, field, item, need, room } from "./base";
import { previous, rtpHistory, visits as visitSection } from "./sections";
const day = (d: Date) => d.toISOString().slice(0, 10);
export async function myComplaints(
  token: string,
  query: Record<string, string>,
): Promise<Listing> {
  const { q, status, page } = query;
  const data = await queue(token, { q, status, page });
  return {
    page: data.page,
    more: data.more,
    stages: assignedStates.map((value) => ({ value, label: labels[value] })),
    items: data.rows.map((r) =>
      item(r.work, data.now, "Engineer", {
        assignedAt: r.assignedAt,
        closure: r.closures[0],
      }),
    ),
  };
}
export async function engineerCase(token: string, id: string): Promise<Case> {
  const { rows, visits, now, today } = await queue(token, { id });
  const r = rows.at(0);
  if (!r || !visits) throw new Missing();
  const { work } = r;
  const latest = visits.history.at(0);
  const hidden = {
    id: r.id,
    version: String(visits.version),
    assignmentId: visits.assignmentId,
  };
  const mine = work.step?.owner === "Engineer";
  const refused =
    r.status === "FOLLOW_UP" && visits.requests[0]?.status === "REJECTED"
      ? visits.requests[0]
      : null;
  const plan = (move: boolean): Action => ({
    key: move ? "reschedule" : "schedule",
    title: move ? "Change the visit date" : "Schedule the visit",
    button: move ? "Save new date" : "Save visit date",
    command: "visits",
    hidden: { ...hidden, kind: move ? "reschedule" : "schedule" },
    fields: [
      field("plannedDate", "Visit date", "date", {
        ...need,
        value: move
          ? latest && day(latest.plannedDate)
          : latest?.followUp && day(latest.followUp) >= today
            ? day(latest.followUp)
            : today,
      }),
      field("plannedTime", "Time, if agreed", "time", {
        value: move ? latest?.plannedTime : null,
      }),
      ...(move
        ? [field("reason", "Why is the date changing?", "multiline", need)]
        : []),
    ],
  });
  const booked = r.status === "VISIT_SCHEDULED" && !!latest;
  const actions: Action[] = [];
  if (mine && canSchedule(r.status)) actions.push(plan(false));
  if (booked)
    actions.push({
      key: "report",
      title: "Record the visit",
      help: visits.inspectionOnly
        ? "Read the serial number only. The Plant Admin confirms the product before any repair."
        : "Answer a few short questions. You can save a draft without a connection.",
      button: "Record visit",
      command: "visits",
      screen: "visit-report",
      hidden,
      fields: [],
    });
  if (r.status === "RTP_RECOMMENDED" && latest?.outcome === "RTP_RECOMMENDED")
    actions.push({
      key: "request",
      title: "Ask for plant repair approval",
      button: "Send request",
      command: "rtp",
      hidden: { ...hidden, action: "submit", visitId: latest.id },
      fields: [
        field("reason", "Why it must be repaired at the plant", "multiline", {
          ...need,
          maxLength: 2000,
          value: latest.reason,
        }),
        field("remarks", "Anything else to add?", "multiline", {
          maxLength: 2000,
        }),
      ],
    });
  return {
    desk: "Engineer",
    version: visits.version,
    work: item(work, now, "Engineer", {
      assignedAt: r.assignedAt,
      closure: r.closures[0],
    }),
    phases: phases(
      r.status,
      visits.requests.some((q) => q.status === "APPROVED"),
      r.closures[0]?.outcome,
    ),
    mine,
    notice: refused
      ? "Plant repair was not approved. " + (refused.decisionNotes ?? "")
      : visits.inspectionOnly
        ? "The product is not verified yet. Repair and plant repair requests open after the Plant Admin confirms the serial number."
        : null,
    question: null,
    actions,
    other: booked ? [plan(true)] : [],
    visit: booked
      ? {
          id: r.id,
          assignmentId: visits.assignmentId,
          version: visits.version,
          issue: r.issue ?? "",
          today,
          expectedSerial: visits.registered ?? r.serial,
          inspectionOnly: visits.inspectionOnly,
          planned: [dateLabel(latest.plannedDate), latest.plannedTime]
            .filter(Boolean)
            .join(", "),
        }
      : null,
    contact: {
      phone: r.detail?.phone || null,
      email: r.detail?.email || null,
      address: r.location || null,
    },
    facts: facts({
      Problem: r.issue,
      Description: r.detail?.description !== r.issue && r.detail?.description,
      Product: r.model,
      "Serial number": r.serial || "Not known yet",
      Plant: work.plant,
      Engineer: work.engineer,
    }),
    room: room(visits.room),
    sections: [
      ...visitSection(visits.history),
      ...rtpHistory(visits.requests),
      ...previous(visits.previous),
    ],
    tags: [],
    links: [],
  };
}
// The numbers of the web dashboard for this person's own desk.
export async function deskCounts(token: string) {
  const { panels } = await dashboard(token, {});
  return panels.flatMap((p) =>
    Object.entries(p.summary).map(([label, value]) => ({
      label,
      value: String(value ?? 0),
    })),
  );
}
