import "server-only";
import type { Timeline, productHistory } from "../field-visits/repository";
import { labels } from "../field-visits/schemas";
import { names as repairNames, type Action } from "../repairs/schemas";
import { names as decisionNames } from "../decisions/schemas";
import { actions as returnNames } from "../plant-receipts/schemas";
import type { returns } from "../plant-receipts/repository";
import type { Listing } from "../complaints/repository";
import type { Fact, Section, TimelineEvent } from "./contract";
import { dateLabel, facts, stamp, type Json } from "./base";
type Returns = Awaited<ReturnType<typeof returns>>;
export type Return = Returns["rows"][number];
const newest = (a: TimelineEvent, b: TimelineEvent) => b.at.localeCompare(a.at);
export function section(
  key: string,
  title: string,
  content: { events?: TimelineEvent[]; facts?: Fact[]; note?: string },
): Section[] {
  const count = content.events?.length;
  if (!count && !content.facts?.length) return [];
  return [
    {
      key,
      title,
      ...(count && { note: String(count) }),
      ...content,
      ...(content.events && { events: [...content.events].sort(newest) }),
    },
  ];
}
const checks: Record<string, string> = {
  Matched: "matches our record",
  Mismatch: "different from our record",
  Unavailable: "could not be read",
  "Reported match": "matches what was reported",
  "Previously unknown": "first reading of this serial",
};
export function visits(history: Timeline) {
  return section("visits", "Engineer visits", {
    events: history.map((v) => ({
      key: v.id,
      at: v.recordedAt.toISOString(),
      by: v.assignment.engineer.displayName,
      title: v.outcome
        ? labels[v.outcome]
        : (v.kind === "reschedule" ? "Visit moved to " : "Visit booked for ") +
          [dateLabel(v.plannedDate), v.plannedTime].filter(Boolean).join(", "),
      facts: facts({
        "Serial number":
          v.verification &&
          (v.observedSerial ?? "Not read") +
            " (" +
            (checks[v.verification] ?? v.verification) +
            ")",
        "Visited on": v.actualDate && dateLabel(v.actualDate),
        Reason: v.reason,
        Condition: v.condition,
        "Reported problem": v.problem,
        Findings: v.findings,
        "Work done": v.repair,
        Result: v.resolution,
        Remarks: v.remarks,
        "Next visit": v.followUp && dateLabel(v.followUp),
      }),
    })),
  });
}
export function previous(
  cases: Awaited<ReturnType<typeof productHistory>>,
): Section[] {
  return cases.map((c) => {
    const last = c.closures.at(-1);
    return {
      key: "previous-" + c.reference,
      title: "Earlier service: " + (c.issue || c.reference),
      note:
        c.reference +
        (c.previous ? ", repeat of " + c.previous : "") +
        (last
          ? (last.reopened ? ", reopened " : ", closed ") +
            stamp(last.recordedAt)
          : ""),
      events: [
        ...c.visits.map((v) => ({
          key: "v" + v.version,
          at: v.actualDate?.toISOString() ?? "",
          title: labels[v.outcome ?? ""] ?? "Visit",
          facts: facts({
            "Serial number": v.observedSerial,
            Findings: v.findings,
            "Work done": v.repair,
            Result: v.resolution,
            Remarks: v.remarks,
          }),
        })),
        ...c.returns.flatMap((r, i) => [
          ...r.repairs.map((e, n) => ({
            key: "r" + i + "-" + n,
            at: e.date.toISOString(),
            title: repairNames[e.kind as Action] ?? e.kind,
            text: e.summary,
          })),
          ...(r.challan?.plan?.dispatch
            ? [
                {
                  key: "d" + i,
                  at: r.challan.plan.dispatch.dispatchedAt.toISOString(),
                  title: "Sent to the customer",
                  text: r.challan.plan.courier + ", " + r.challan.plan.tracking,
                },
              ]
            : []),
        ]),
      ],
    };
  });
}
const movement: Record<string, string> = {
  person: "Handed over by",
  condition: "Condition",
  accessories: "Accessories",
  damage: "Damage",
  challan: "Challan",
  reason: "Reason",
  remarks: "Remarks",
};
export function movements(r: Return, contact: boolean) {
  return section("returns", "Return history", {
    events: [
      ...r.movements.map((e) => {
        const d = e.details as Json;
        return {
          key: e.id,
          at: e.recordedAt.toISOString(),
          by: e.actor.displayName,
          title:
            e.kind === "plan"
              ? e.mode === "pickup"
                ? "Pickup planned"
                : "Customer drop-off planned"
              : returnNames[e.kind as keyof typeof returnNames],
          facts: facts({
            Number: e.reference,
            "Serial number": e.serial,
            "Serial check": e.verification,
            "Happened on": e.occurredAt && stamp(e.occurredAt),
            Employee: e.employee?.displayName,
            "Expected date": d.expected && dateLabel(d.expected),
            ...(contact && { Address: d.address, Contact: d.contact }),
            ...Object.fromEntries(
              Object.entries(movement).map(([k, label]) => [label, d[k]]),
            ),
          }),
        };
      }),
      ...r.complaint.decisions.map((e) => ({
        key: e.id,
        at: e.recordedAt.toISOString(),
        by: e.actor.displayName,
        title: decisionNames[e.kind],
        text: e.reason,
      })),
    ],
  });
}
const work: Record<string, string> = {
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
  removed: "Removed",
  result: "Result",
  checks: "Tests",
  remarks: "Remarks",
};
export function repairs(history: Returns["history"]) {
  return section("repairs", "Repair history", {
    events: history.map((e) => {
      const d = e.details as Json;
      return {
        key: e.id,
        at: e.recordedAt.toISOString(),
        by: e.performer.displayName,
        title: repairNames[e.kind as Action] ?? e.kind,
        facts: facts({
          Date: dateLabel(e.actual),
          Quantity:
            e.quantity && e.quantity.toString() + (d.unit ? " " + d.unit : ""),
          "Expected date": d.expected && dateLabel(d.expected),
          ...Object.fromEntries(
            Object.entries(work).map(([k, label]) => [label, d[k]]),
          ),
        }),
      };
    }),
  });
}
export function shipment(
  dc: Returns["challans"][number] | undefined,
  decisions: Return["complaint"]["decisions"],
): Section[] {
  if (!dc) return [];
  const { plan } = dc,
    sent = plan?.dispatch,
    to = dc.destination as Json;
  return [
    {
      key: "shipment",
      title: "Shipment",
      note: dc.number,
      facts: [
        ...facts({
          "Delivery challan": dc.number + ", " + dateLabel(dc.issued),
          Reason: dc.reason,
          "Deliver to": [
            to.recipient,
            to.address,
            to.city,
            to.state,
            to.postalCode,
            to.phone,
          ]
            .filter(Boolean)
            .join(", "),
          Courier: plan && plan.courier + ", " + plan.tracking,
          Packing: plan?.packaging,
          "Expected delivery": plan?.expected && dateLabel(plan.expected),
          Dispatched:
            sent && stamp(sent.dispatchedAt) + " by " + sent.actor.displayName,
          "Delivery problems": decisions
            .filter((d) => d.kind === "delivery.problem")
            .map((d) => stamp(d.recordedAt) + ": " + d.reason)
            .join("\n"),
          Delivered:
            sent?.delivery &&
            [
              dateLabel(sent.delivery.delivered),
              sent.delivery.recipient,
              sent.delivery.source,
              sent.delivery.acknowledgment,
            ]
              .filter(Boolean)
              .join(", "),
        }),
        ...(plan?.url
          ? [
              {
                label: "Tracking page",
                value: "Open courier page",
                link: plan.url,
              },
            ]
          : []),
      ],
    },
  ];
}
type Record_ = NonNullable<Listing["record"]>;
const escalations: Record<string, string> = {
  raise: "Escalation raised",
  resolve: "Escalation solved",
  follow: "Escalation follow-up",
  closure: "Escalation ended",
};
const closings: Record<string, string> = {
  RESOLVED: "Complaint closed",
  CANCELLED: "Complaint cancelled",
  SETTLED: "Complaint settled without return",
};
const say = (...text: (string | null | undefined)[]) =>
  text.filter(Boolean).join(". ") || undefined;
export function caseHistory(r: Record_, panel: Listing["panel"]) {
  return section("history", "Case history", {
    events: [
      ...r.history
        .filter(
          (h, i, all) =>
            h.status !== "CLOSED" && h.status !== all[i - 1]?.status,
        )
        .map((h) => ({
          key: h.id,
          at: h.occurredAt.toISOString(),
          title: labels[h.status] ?? h.status,
        })),
      ...(panel?.history ?? []).map((h) => ({
        key: h.id,
        at: h.assignedAt.toISOString(),
        by: h.dispatcher.displayName,
        title: "Given to " + h.engineer.displayName,
        text: say(h.reason),
      })),
      ...r.decisions.map((d) => ({
        key: d.id,
        at: d.recordedAt.toISOString(),
        by: d.actor.displayName,
        title: decisionNames[d.kind],
        text: say(
          d.reason,
          d.kind === "serial.link" && d.previousSerial
            ? "Earlier serial: " + d.previousSerial
            : null,
        ),
      })),
      ...r.escalations.map((e) => ({
        key: e.id,
        at: e.recordedAt.toISOString(),
        by: e.actor.displayName,
        title: escalations[e.kind],
        text: say(e.remarks),
      })),
      ...r.closures.map((e) => ({
        key: e.id,
        at: e.recordedAt.toISOString(),
        by: e.actor.displayName,
        title: e.reopened ? "Complaint reopened" : closings[e.outcome],
        text: say(e.reason, e.remarks),
      })),
    ],
  });
}
export function rtpHistory(requests: Listing["requests"]) {
  const states: Record<string, string> = {
    PENDING: "Plant repair requested",
    APPROVED: "Plant repair approved",
    REJECTED: "Plant repair not approved",
  };
  return section("rtp", "Plant repair requests", {
    events: requests.map((q) => ({
      key: q.id,
      at: (q.decidedAt ?? q.requestedAt).toISOString(),
      by: q.reviewer?.displayName ?? q.requester.displayName,
      title: states[q.status] ?? q.status,
      facts: facts({
        "Requested by": q.requester.displayName + ", " + stamp(q.requestedAt),
        Reason: q.reason,
        Remarks: q.remarks,
        "Decision note": q.decisionNotes,
      }),
    })),
  });
}
