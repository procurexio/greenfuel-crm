import "server-only";
import { Missing } from "@/lib/server/api";
import { plantMinute } from "@/lib/time";
import { phases } from "../journey/steps";
import { returns } from "../plant-receipts/repository";
import {
  choices,
  options,
  type actions as names,
} from "../plant-receipts/schemas";
import {
  incomingStages,
  transitions,
  type Action as Repair,
} from "../repairs/schemas";
import { forms as repairForms, order } from "../repairs/forms";
import { clearance, queues, source } from "../dispatch/schemas";
import type { Action, Case, Field, Listing, Option } from "./contract";
import {
  entries,
  facts,
  field,
  item,
  more,
  need,
  room,
  stamp,
  type Json,
} from "./base";
import {
  movements,
  previous,
  repairs,
  shipment,
  visits,
  type Return,
} from "./sections";
type Data = Awaited<ReturnType<typeof returns>>;
export async function operationList(
  token: string,
  query: Record<string, string>,
  incoming: boolean,
): Promise<Listing> {
  const { q, stage, page } = query;
  const data = await returns(token, { q, stage, page }, incoming);
  const now = data.now.getTime();
  return {
    page: data.f.page,
    more: data.more,
    stages: entries({
      ...(incoming ? incomingStages : choices),
      ...(data.showShipping && queues),
    }),
    items: data.rows.map((r) =>
      item(data.works.get(r.complaintId)!, now, incoming ? "BRC" : "Team", {
        requestId: r.id,
        closure: r.complaint.closures[0],
      }),
    ),
  };
}
const staff = (people: Data["team"]): Option[] =>
  people.map((e) => ({ value: e.id, label: e.displayName }));
const serialHint = (expected: string | null) =>
  (expected ? "Our record says " + expected + ". " : "") +
  "Type what you see. Leave blank only if you cannot read it.";
type Kind = keyof typeof names;
const rank = ["pickup", "gate", "grn", "handover", "failed", "plan"];
function returnActions(r: Return, data: Data): Action[] {
  const c = r.complaint,
    d = c.details as Json;
  const work = data.works.get(c.id)!;
  const now = plantMinute(data.now),
    today = now.slice(0, 10);
  const saved = r.movements.find((e) => e.kind === "plan")?.details as
    Json | undefined;
  const expected = c.unit?.serialCanonical ?? c.reportedSerial;
  const kinds = options(
    c.status,
    r.movements.some((e) => e.kind === "gate"),
    work.facts.grn,
    work.facts.verified,
  );
  const remarks = field("remarks", "Remarks (optional)", "multiline");
  const base = { requestId: r.id, version: String(c.version) };
  const when = (label: string) =>
    field("actual", label, "datetime", { ...need, value: now, max: now });
  const plan = (mode: string, change: boolean): Action => ({
    key: change ? "plan" : mode,
    title: change
      ? "Change the plan"
      : mode === "pickup"
        ? "We collect it"
        : "Customer brings it",
    help: change
      ? "Save a new date or address."
      : mode === "pickup"
        ? "The Plant Team picks it up from the customer."
        : "The customer drops it off at the plant.",
    button: "Save plan",
    command: "plant-receipts",
    hidden: { ...base, kind: "plan", mode },
    fields: [
      field(
        "expected",
        mode === "pickup" ? "Pickup date" : "Expected date, if agreed",
        "date",
        {
          required: mode === "pickup",
          value: mode === "pickup" ? today : null,
        },
      ),
      field("contact", "Customer contact", "text", {
        ...need,
        value: saved?.contact ?? (d.phone || d.email),
      }),
      field(
        "address",
        mode === "pickup" ? "Pickup address" : "Customer address",
        "multiline",
        { ...need, maxLength: 500, value: saved?.address ?? work.place },
      ),
      field("employeeId", "Who is responsible? (optional)", "select", {
        options: [{ value: "", label: "Decide later" }, ...staff(data.team)],
        value: data.me,
      }),
      remarks,
    ],
  });
  if (c.status === "RTP_APPROVED" && kinds.length)
    return [plan("pickup", false), plan("dropoff", false)];
  const physical = (gate: boolean): Field[] => [
    field(
      "person",
      gate ? "Who brought it?" : "Who gave it to you?",
      "text",
      need,
    ),
    field("serial", "Serial number on the product", "serial", {
      hint: serialHint(expected),
    }),
    field("condition", "Condition, for example: used, no damage", "text", need),
    field("accessories", "Accessories received (optional)"),
    ...(gate ? [field("damage", "Visible damage (optional)")] : []),
    field("challan", "Challan or movement number (optional)"),
  ];
  const forms: Record<
    Exclude<Kind, "plan">,
    Omit<Action, "key" | "command" | "hidden">
  > = {
    pickup: {
      title: "I collected the product",
      help: "Next, receive it at the plant gate.",
      button: "Save pickup",
      fields: [
        when("When did you collect it?"),
        field("employeeId", "Who collected it?", "select", {
          ...need,
          options: staff(data.team),
          value: data.me,
        }),
        ...physical(false),
        remarks,
      ],
    },
    gate: {
      title: "The product arrived",
      help: "Check the serial number and condition.",
      button: "Save receipt",
      fields: [
        when("When did it arrive?"),
        ...physical(true),
        field(
          "remarks",
          "Remarks (needed if there is no serial number)",
          "multiline",
        ),
        field(
          "confirmed",
          "The product is physically at this plant",
          "check",
          need,
        ),
      ],
    },
    failed: {
      title: "The pickup failed",
      help: "The pickup stays open for another try.",
      button: "Save failed attempt",
      fields: [
        when("When did you try?"),
        field("reason", "Why did the pickup fail?", "multiline", {
          ...need,
          maxLength: 500,
        }),
        remarks,
      ],
    },
    grn: {
      title: "Enter the GRN",
      button: "Save GRN",
      fields: [
        field("reference", "GRN number", "text", need),
        field("date", "GRN date", "date", {
          ...need,
          value: today,
          max: today,
        }),
        remarks,
      ],
    },
    handover: {
      title: "Hand over to the Repair Centre",
      button: "Save handover",
      fields: [
        when("When did you hand it over?"),
        field("employeeId", "Who received it at the Repair Centre?", "select", {
          ...need,
          options: staff(data.brc),
          value: data.brc.length === 1 ? data.brc[0].id : null,
        }),
        field(
          "condition",
          "Condition, for example: used, no damage",
          "text",
          need,
        ),
        field("accessories", "Accessories (optional)"),
        remarks,
      ],
    },
  };
  return [...kinds]
    .sort((a, b) => rank.indexOf(a) - rank.indexOf(b))
    .map((kind) =>
      kind === "plan"
        ? plan(r.movements[0]?.mode ?? "pickup", true)
        : {
            key: kind,
            command: "plant-receipts" as const,
            hidden: { ...base, kind },
            ...forms[kind],
          },
    );
}
function repairActions(r: Return, data: Data): Action[] {
  const { history } = data;
  const { status, version } = r.complaint;
  const today = plantMinute(data.now).slice(0, 10);
  const begun = history.find((e) => e.kind === "start")?.version ?? 0;
  const started =
    begun > (history.find((e) => e.kind === "complete")?.version ?? 0);
  const parts = history
    .filter((e) => e.kind === "part" && e.version > begun)
    .map((p) => (p.details as Json).part);
  return (Object.keys(transitions(status, started)) as Repair[])
    .sort((a, b) => order.indexOf(a) - order.indexOf(b))
    .map((kind) => {
      const form = repairForms[kind];
      return {
        key: kind,
        title:
          kind === "start" && status === "REWORK"
            ? "Start the rework"
            : kind === "start" && status === "QC_PASSED"
              ? "Reopen the repair"
              : form.title,
        help: form.help,
        button: form.button,
        command: "repairs",
        ...(kind === "complete" && {
          notice: parts.length
            ? "Parts recorded for this repair: " + parts.join(", ") + "."
            : "No parts are recorded for this repair. If you used any, add them first with “Add a part used”.",
        }),
        hidden: {
          requestId: r.id,
          version: String(version),
          kind,
          ...(kind === "complete" && {
            usage: parts.length ? "recorded" : "none",
          }),
        },
        fields: [
          field("actual", "Date", "date", {
            ...need,
            value: today,
            max: today,
          }),
          field(
            "performerId",
            kind === "pass" || kind === "fail" ? "Checked by" : "Technician",
            "select",
            { ...need, options: staff(data.brc), value: data.me },
          ),
          ...form.fields.map(([name, label, required]) =>
            field(
              name,
              label,
              name === "quantity"
                ? "number"
                : name === "expected"
                  ? "date"
                  : ["unit", "code", "part"].includes(name)
                    ? "text"
                    : "multiline",
              {
                maxLength: 2000,
                ...(name === "quantity" && { value: "1" }),
                ...(required ? need : more),
              },
            ),
          ),
        ],
      };
    });
}
function shippingActions(
  r: Return,
  dc: Data["challans"][number] | undefined,
  now: string,
): { actions: Action[]; notice: string | null } {
  const c = r.complaint;
  const today = now.slice(0, 10);
  const job = r.movements.find((e) => e.kind === "handover");
  const plan = dc?.plan,
    sent = plan?.dispatch;
  const remarks = field("remarks", "Remarks (optional)", "multiline", {
    maxLength: 1000,
  });
  const version = String(c.version);
  if (sent)
    return {
      notice: null,
      actions: [
        {
          key: "deliver",
          title: "It was delivered",
          help: "The Plant Admin reviews and closes the case.",
          button: "Confirm delivery",
          command: "dispatch",
          hidden: { kind: "deliver", id: sent.id, version },
          fields: [
            field("delivered", "Delivery date", "date", {
              ...need,
              value: today,
              max: today,
            }),
            field("source", "How do you know?", "text", {
              ...need,
              hint: "For example: courier website, customer call",
            }),
            field("recipient", "Received by (optional)"),
            field("acknowledgment", "Proof or reference (optional)"),
            remarks,
          ],
        },
        {
          key: "problem",
          title: "There is a problem",
          help: "Customer away, wrong address or a delay. The shipment stays open.",
          button: "Save problem",
          command: "dispatch",
          hidden: { kind: "problem", id: sent.id, version },
          fields: [
            field(
              "reason",
              "What happened, and what is next?",
              "multiline",
              need,
            ),
          ],
        },
      ],
    };
  const cleared = job && clearance(job.repairs, c.decisions);
  if (!cleared || (dc && cleared.qcId !== dc.qcId))
    return {
      actions: [],
      notice:
        "The latest repair has no passed quality check. Check the repair history.",
    };
  const base = { requestId: r.id, version };
  if (!dc) {
    // Needed on the challan, so this is the one place where the Repair Centre sees the address.
    const original = source(c.customerName, c.details, c.original);
    const to: [keyof typeof original, string, Field["type"]][] = [
      ["recipient", "Customer name", "text"],
      ["phone", "Phone", "phone"],
      ["address", "Address", "multiline"],
      ["city", "City", "text"],
      ["state", "State", "text"],
      ["postalCode", "PIN code", "text"],
    ];
    return {
      notice: null,
      actions: [
        {
          key: "dc",
          title: "Enter the delivery challan",
          button: "Save challan",
          command: "dispatch",
          hidden: { ...base, kind: "dc" },
          fields: [
            field("number", "Challan number", "text", {
              ...need,
              maxLength: 128,
            }),
            field("issued", "Challan date", "date", {
              ...need,
              value: today,
              max: today,
            }),
            field("reason", "Reason for sending", "text", {
              ...need,
              value: cleared.qcId
                ? "Repaired product returned to customer"
                : "Product returned without repair",
            }),
            ...to.map(([name, label, type]) =>
              field(name, label, type, {
                ...need,
                value: original[name],
                readOnly: !!original[name],
              }),
            ),
            remarks,
            field(
              "verified",
              "I checked the name, phone and address with the customer",
              "check",
              need,
            ),
          ],
        },
      ],
    };
  }
  if (!plan)
    return {
      notice: null,
      actions: [
        {
          key: "prepare",
          title: "Book the courier",
          button: "Save courier details",
          command: "dispatch",
          hidden: { ...base, kind: "prepare" },
          fields: [
            field("courier", "Courier company", "text", need),
            field("tracking", "Tracking number (AWB)", "text", need),
            field("proposed", "Planned dispatch date", "date", {
              ...need,
              value: today,
            }),
            field("expected", "Expected delivery (optional)", "date", {
              min: today,
            }),
            field("packaging", "Packing", "text", {
              ...need,
              hint: "For example: original box, sealed",
            }),
            field("accessories", "Accessories packed", "text", more),
            field("booking", "Booking number", "text", more),
            field("contact", "Courier contact", "text", more),
            field("url", "Tracking link", "url", more),
            remarks,
          ],
        },
      ],
    };
  return {
    notice:
      plan.courier + ", tracking " + plan.tracking + ", challan " + dc.number,
    actions: [
      {
        key: "dispatch",
        title: "Hand the product to the courier",
        button: "Record dispatch",
        command: "dispatch",
        hidden: { ...base, kind: "dispatch" },
        fields: [
          field("serial", "Serial number on the product", "serial", {
            ...need,
            hint: "Scan or type it once more before it leaves.",
          }),
          field("actual", "When did the courier take it?", "datetime", {
            ...need,
            value: now,
            max: now,
          }),
          remarks,
          field("confirmed", "The courier has the product", "check", need),
        ],
      },
    ],
  };
}
export async function operationCase(
  token: string,
  id: string,
  incoming: boolean,
): Promise<Case> {
  const data = await returns(token, { id }, incoming);
  const r = data.rows.at(0);
  if (!r || !data.room) throw new Missing();
  const c = r.complaint,
    d = c.details as Json,
    original = c.original as Json;
  const work = data.works.get(c.id)!;
  const desk = incoming ? "BRC" : "Team";
  const mine =
    work.step?.owner === desk && (incoming ? data.repair : data.manage);
  const dc = data.shippingIds.includes(r.id)
    ? data.challans.find((x) => x.requestId === r.id)
    : undefined;
  const now = plantMinute(data.now);
  const shipping =
    incoming && ["READY_DISPATCH", "DISPATCHED"].includes(c.status);
  const step = !mine
    ? { actions: [], notice: null }
    : shipping
      ? data.shippingIds.includes(r.id)
        ? shippingActions(r, dc, now)
        : { actions: [], notice: null }
      : {
          actions: incoming ? repairActions(r, data) : returnActions(r, data),
          notice: null,
        };
  return {
    desk,
    version: c.version,
    work: item(work, data.now.getTime(), desk, {
      requestId: r.id,
      closure: c.closures[0],
    }),
    phases: phases(c.status, true, c.closures[0]?.outcome),
    mine,
    question:
      step.actions.length < 2
        ? null
        : c.status === "RTP_APPROVED"
          ? "How will the product come in?"
          : c.status === "QC_PENDING"
            ? "Result of the quality check"
            : shipping
              ? "What happened to the delivery?"
              : incoming
                ? "What do you want to record?"
                : "What happened?",
    ...step,
    other: [],
    visit: null,
    contact: incoming
      ? { phone: null, email: null, address: null }
      : {
          phone: d.phone || null,
          email: d.email || null,
          address: work.place || null,
        },
    facts: facts({
      Problem: original.issue || d.issue,
      Product: work.product,
      "Serial number": work.serial || "Not known yet",
      "Engineer found": r.visit.findings,
      "Why plant repair": r.reason,
      "Approved by":
        r.reviewer &&
        r.reviewer.displayName + (r.decidedAt ? ", " + stamp(r.decidedAt) : ""),
      "Approval note": r.decisionNotes,
      Engineer: c.assignments[0]?.engineer.displayName,
      Plant: work.plant,
    }),
    room: room(data.room),
    sections: [
      ...shipment(dc, c.decisions),
      ...(data.monitor ? repairs(data.history) : []),
      ...movements(r, !incoming),
      ...(data.monitor ? visits(data.visits) : []),
      ...previous(data.previous),
    ],
    tags: [],
    links: [],
  };
}
