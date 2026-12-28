import "server-only";
import { Missing } from "@/lib/server/api";
import { plantDay } from "@/lib/time";
import { cancellable, identityStates } from "../complaints/identity";
import { complaints, type Listing as Data } from "../complaints/repository";
import { sources, states } from "../complaints/schemas";
import { cancellations, settlements } from "../decisions/schemas";
import { assignedStates, labels } from "../field-visits/schemas";
import { phases } from "../journey/steps";
import { approvals } from "../rtp/repository";
import { names as rtpNames, statuses as rtpStatuses } from "../rtp/schemas";
import { activeKinds, bands, delayed, thresholds } from "../sla/clock";
import { monitor } from "../sla/repository";
import { messageNames, messageProblems, scores } from "../tracking/schemas";
import type {
  Action,
  Case,
  Fact,
  Field,
  IntakeOptions,
  Listing,
  Section,
  WorkItem,
} from "./contract";
import {
  age,
  dateLabel,
  entries,
  facts,
  field,
  item,
  list,
  more,
  need,
  pick,
  room,
  stamp,
  statusLabel,
  type Json,
} from "./base";
import { caseHistory, rtpHistory, visits as visitSection } from "./sections";
type Row = NonNullable<Data["record"]>;
type Query = Record<string, string>;
export async function complaintList(
  token: string,
  query: Query,
): Promise<Listing> {
  const { q, status, page, plantId, source, identification, portal } = query;
  const data = await complaints(token, {
    q,
    status,
    page,
    plantId,
    source,
    identification,
    portal,
  });
  return {
    page: data.f.page,
    more: data.more,
    stages: [
      { value: "ACTIVE", label: "Open" },
      { value: "NEW", label: "Not assigned" },
      { value: "PENDING_CLOSURE", label: "Waiting to be closed" },
      { value: "REOPENED", label: "Reopened" },
      { value: "REPEATS", label: "Repeat complaints" },
      ...assignedStates.map((value) => ({ value, label: labels[value] })),
    ],
    items: data.rows.map((r) =>
      item(data.works.get(r.id)!, data.now, "Admin", {
        closure: r.closures[0],
      }),
    ),
  };
}
export async function pendingList(
  token: string,
  query: Query,
): Promise<Listing> {
  const { q, band, team, escalated, sort, page, plantId } = query;
  const data = await monitor(token, {
    q,
    band,
    team,
    escalated,
    sort,
    page,
    plantId,
  });
  return {
    page: data.f.page,
    more: data.more,
    total: data.total,
    counts: bands.map((b) => ({
      value: b,
      label: thresholds[b].label,
      count: data.counts[b],
    })),
    items: data.rows.map((c): WorkItem => ({
      id: c.id,
      requestId: c.requests[0]?.id ?? null,
      reference: c.reference,
      status: c.status,
      statusLabel: c.stage.title ?? statusLabel(c.status),
      customer: c.customerName,
      product: c.model?.name ?? (c.reportedModel || "Product not known"),
      serial: c.unit?.serialCanonical ?? c.reportedSerial,
      issue: c.open ? "Escalated" : "",
      phone: null,
      place: null,
      plant: c.plant.name,
      engineer: c.assignments[0]?.engineer.displayName ?? null,
      registeredAt: c.registeredAt.toISOString(),
      due: null,
      time: null,
      closed: false,
      age: age(c.registeredAt, data.now),
      step: {
        owner:
          c.stage.team === "Field Engineer"
            ? "Engineer"
            : c.stage.team === "Plant Team"
              ? "Team"
              : c.stage.team === "BRC"
                ? "BRC"
                : "Admin",
        ownerName: c.stage.team === "BRC" ? "Repair Centre" : c.stage.team,
        title: c.stage.title,
        help: "",
        waiting:
          c.stage.title +
          (c.stage.days ? ", for " + c.stage.days + " days" : ""),
      },
    })),
  };
}
export async function approvalList(
  token: string,
  query: Query,
): Promise<Listing> {
  const { q, status, page } = query;
  const data = await approvals(token, { q, status, page });
  return {
    page: data.f.page,
    more: data.more,
    counts: [...rtpStatuses].map((value) => ({
      value,
      label: rtpNames[value],
      count: data.counts.find((c) => c.status === value)?._count ?? 0,
    })),
    items: data.rows.map((r): WorkItem => {
      const c = r.complaint;
      return {
        id: r.id,
        requestId: r.id,
        reference: c.reference,
        status: r.status,
        statusLabel: rtpNames[r.status],
        customer: c.customerName,
        product: c.reportedModel || "Product not known",
        serial: c.reportedSerial,
        issue: r.reason,
        phone: null,
        place: null,
        plant: c.plant.name,
        engineer: c.assignments[0]?.engineer.displayName ?? null,
        registeredAt: r.requestedAt.toISOString(),
        due: null,
        time: null,
        closed: r.status !== "PENDING",
        age: age(
          c.registeredAt,
          Date.now(),
          c.closures[0]?.reopened ? null : c.closures[0],
        ),
        step: null,
      };
    }),
  };
}
// The complaint behind a plant repair request.
export async function approvalTarget(token: string, id: string) {
  const { record } = await approvals(token, { id });
  if (!record) throw new Missing();
  return record.complaintId;
}
const long = { ...need, maxLength: 1000 } as const;
export function detailFields(data: Json = {}): Field[] {
  return [
    field("issue", "Problem in a few words", "text", {
      ...need,
      maxLength: 160,
      value: data.issue,
    }),
    field("description", "What did the customer say?", "multiline", {
      ...need,
      maxLength: 3000,
      value: data.description,
    }),
    field("phone", "Phone", "phone", {
      maxLength: 32,
      value: data.phone,
      hint: "Give at least a phone number or an email.",
    }),
    field("email", "Email", "email", { maxLength: 254, value: data.email }),
    field("address", "Service address", "multiline", {
      ...need,
      maxLength: 500,
      value: data.address,
    }),
    field("city", "City", "text", { maxLength: 100, value: data.city }),
    field("postalCode", "PIN code", "text", {
      maxLength: 20,
      value: data.postalCode,
    }),
    field("remarks", "Remarks", "multiline", {
      ...more,
      maxLength: 1000,
      value: data.remarks,
    }),
    field("invoiceRef", "SAP invoice number", "text", {
      ...more,
      maxLength: 128,
      value: data.invoiceRef,
    }),
    field("purchaseDate", "Purchase date", "date", {
      ...more,
      value: data.purchaseDate,
    }),
  ];
}
function assignment(
  hidden: Record<string, string>,
  choices: NonNullable<Data["panel"]>["choices"],
  transfer: boolean,
  key = transfer ? "transfer" : "assign",
): Action {
  const load = (n: number) =>
    n === 0 ? "No open cases" : n === 1 ? "1 open case" : n + " open cases";
  return {
    key,
    title: transfer ? "Change the engineer" : "Assign an engineer",
    button: transfer ? "Change engineer" : "Assign engineer",
    command: "complaints",
    hidden: { ...hidden, action: "assign" },
    ...(!choices.length && {
      notice:
        "There is no " +
        (transfer ? "other " : "") +
        "active engineer at this plant. Add one under Employees.",
    }),
    fields: [
      field("engineerId", transfer ? "New engineer" : "Engineer", "select", {
        ...need,
        options: choices.map((c) => ({
          value: c.id,
          label: c.name,
          help:
            load(c.open) + (c.available ? "" : ". No email address on record."),
        })),
      }),
      field(
        "reason",
        transfer ? "Why are you changing the engineer?" : "Note (optional)",
        "multiline",
        { required: transfer, maxLength: 1000 },
      ),
    ],
  };
}
function stepActions(
  r: Row,
  data: Data,
  hidden: Record<string, string>,
): { question: string | null; actions: Record<string, Action[]> } {
  const { known, models, panel } = data;
  const command = "complaints" as const;
  const how = field("reason", "How did you confirm it?", "multiline", long);
  const serial = (value: string | null | undefined, fixed: boolean) =>
    field("serial", "Serial number", "serial", {
      ...need,
      value,
      readOnly: fixed,
    });
  const identity: Action[] = !known
    ? []
    : [
        ...(known.unit
          ? [
              {
                key: "confirm",
                title: "Our record is right",
                help: known.observed
                  ? "It was a typing or reading mistake. Keep " +
                    known.unit +
                    "."
                  : "The serial could not be read, but the product is " +
                    known.unit +
                    ".",
                button: "Keep " + known.unit,
                command,
                hidden: { ...hidden, action: "confirm" },
                fields: [how],
              },
            ]
          : []),
        {
          key: "existing",
          title: known.unit
            ? "It is a different unit"
            : "This unit is already registered",
          help: "Link the complaint to the registered serial.",
          button: "Link this unit",
          command,
          hidden: { ...hidden, action: "link", mode: "existing" },
          fields: [serial(known.observed, !!known.observed), how],
        },
        {
          key: "register",
          title: known.unit
            ? "It is a different, new unit"
            : "This is a new unit",
          help: "Register the serial and link it in one step.",
          button: "Register and link",
          command,
          hidden: { ...hidden, action: "link", mode: "register" },
          fields: [
            serial(known.observed, !!known.observed),
            field("modelId", "Product model", "select", {
              ...need,
              options: pick(models),
              value: r.modelId,
            }),
            how,
          ],
        },
      ];
  const checked = (label: string) => field("verified", label, "check", need);
  const step = (
    key: string,
    title: string,
    help: string,
    button: string,
    fields: Field[],
  ): Action => ({
    key,
    title,
    help,
    button,
    command,
    hidden: { ...hidden, action: "verify", step: key },
    fields,
  });
  const told = checked("I checked these details with the customer or dealer");
  const customer = [
    step(
      "create",
      "Add a new customer",
      "Uses the contact details the dealer sent.",
      "Add customer",
      [
        field("name", "Customer name", "text", {
          ...need,
          value: r.customerName,
        }),
        field("kind", "Type", "select", {
          ...need,
          value: "INDIVIDUAL",
          options: kinds,
        }),
        field(
          "confirmed",
          "Another customer shares this phone or email, and that is correct",
          "check",
        ),
        told,
      ],
    ),
    step(
      "customer",
      "Link an existing customer",
      "Find the code under Customers.",
      "Link customer",
      [field("code", "Customer code, starts with C-", "text", need), told],
    ),
  ];
  const observed = r.status === "FOLLOW_UP" ? (known?.observed ?? null) : null;
  const belongs = checked(
    "I checked that this serial number belongs to the customer",
  );
  const product = [
    ...(!observed && !r.reportedSerial && panel
      ? [
          {
            ...assignment(hidden, panel.choices, false),
            title: "The serial is unknown",
            help: "Send an engineer to read it on site.",
          },
        ]
      : []),
    step(
      "unit",
      "The unit is already registered",
      "Link the complaint to it.",
      "Link unit",
      [serial(observed ?? r.reportedSerial, !!observed), belongs],
    ),
    step(
      "register",
      "It is a new unit",
      "Register the serial and link it in one step.",
      "Register and link",
      [
        serial(observed ?? r.reportedSerial, !!observed),
        field("code", "Model code", "text", {
          ...need,
          value: r.model?.code,
          hint: r.reportedModel
            ? "The dealer wrote: " + r.reportedModel
            : "See Product models",
        }),
        belongs,
      ],
    ),
    ...(!r.catalogRequest && !r.modelId
      ? [
          step(
            "catalog",
            "The model is not in our list",
            "Ask IT to add it.",
            "Send to IT",
            [
              field("note", "What do you know about the model?", "multiline", {
                ...need,
                maxLength: 500,
                value: r.reportedModel,
              }),
              checked("I searched the product models and could not find it"),
            ],
          ),
        ]
      : []),
  ];
  const close: Action = {
    key: "close",
    title: "Close the complaint",
    help: "The time taken is saved.",
    button: "Close complaint",
    command,
    hidden: { ...hidden, action: "close" },
    fields: [
      field("reason", "What solved the problem?", "multiline", long),
      field(
        "remarks",
        "How did you confirm it with the customer?",
        "multiline",
        long,
      ),
    ],
  };
  return {
    question: null,
    actions: {
      customer,
      product,
      assign: panel ? [assignment(hidden, panel.choices, false)] : [],
      identify: identity,
      serial: identity,
      "repair-decision": [
        {
          key: "repair",
          title: "Repair it",
          help: "Send it back to the Repair Centre to continue.",
          button: "Send back to repair",
          command,
          hidden: { ...hidden, action: "repair" },
          fields: [
            field(
              "reason",
              "Instructions for the Repair Centre",
              "multiline",
              long,
            ),
          ],
        },
        {
          key: "return",
          title: "Return it without repair",
          help: "The Repair Centre sends the product back as it is.",
          button: "Return without repair",
          command,
          hidden: { ...hidden, action: "return" },
          fields: [
            field("reason", "Why is it not repaired?", "multiline", long),
          ],
        },
        settle(
          hidden,
          "Settle and close",
          "Replaced, scrapped or refunded. Nothing goes back.",
        ),
      ],
      close:
        r.status === "RESOLVED_SITE"
          ? [
              close,
              {
                key: "again",
                title: "It needs another visit",
                help: "The engineer arranges a new visit.",
                button: "Send engineer again",
                command,
                hidden: { ...hidden, action: "again" },
                fields: [
                  field(
                    "reason",
                    "What still needs to be done?",
                    "multiline",
                    long,
                  ),
                ],
              },
            ]
          : [close],
    },
  };
}
export const kinds = [
  { value: "INDIVIDUAL", label: "Individual" },
  { value: "COMPANY", label: "Business" },
];
function settle(
  hidden: Record<string, string>,
  title: string,
  help: string,
): Action {
  return {
    key: "settle",
    title,
    help,
    button: "Settle and close",
    danger: true,
    command: "complaints",
    hidden: { ...hidden, action: "settle" },
    fields: [
      field("remarks", "How was it settled?", "select", {
        ...need,
        options: list(settlements),
      }),
      field("reason", "Details", "multiline", {
        ...long,
        hint: "For example: replacement serial, credit note number or who agreed.",
      }),
    ],
  };
}
function otherActions(r: Row, data: Data, hidden: Record<string, string>) {
  const { known, panel, now, today } = data;
  const command = "complaints" as const;
  const work = data.works.get(r.id)!;
  const found: Action[] = [];
  const original = r.original as Json;
  if (r.status === "CLOSED")
    found.push({
      key: "reopen",
      title: "Reopen",
      help: "It was closed too early.",
      button: "Reopen complaint",
      command,
      hidden: { ...hidden, action: "reopen" },
      fields: [
        field("reason", "Why was it closed too early?", "multiline", {
          ...long,
          hint: "For a new fault, register a repeat complaint instead.",
        }),
      ],
    });
  if (r.status !== "CLOSED" && delayed(r.registeredAt, now)) {
    const open = activeKinds.includes(r.escalations[0]?.kind ?? "");
    found.push({
      key: "escalate",
      title: open ? "Update the escalation" : "Raise an escalation",
      help: open
        ? "Add a follow-up or mark it solved."
        : "This case is overdue.",
      button: open ? "Save update" : "Raise escalation",
      command,
      hidden: {
        ...hidden,
        action: "escalate",
        ...(!open && { kind: "raise" }),
      },
      fields: [
        ...(open
          ? [
              field("kind", "Update", "select", {
                ...need,
                value: "follow",
                options: entries({
                  follow: "Follow-up, still open",
                  resolve: "Solved, end the escalation",
                }),
              }),
            ]
          : []),
        field(
          "remarks",
          open ? "What happened?" : "Why does this case need attention?",
          "multiline",
          { ...need, maxLength: 1500 },
        ),
      ],
    });
  }
  const engineer = panel?.history.find((h) => !h.endedAt);
  if (engineer && panel)
    found.push({
      ...assignment(hidden, panel.choices, true),
      help: "Now with " + engineer.engineer.displayName + ".",
    });
  if (
    known &&
    work.step?.owner !== "Admin" &&
    r.customerId &&
    !known.verified &&
    (r.creatorId || r.unitId) &&
    (r.unitId ? known.open.length > 0 : true) &&
    identityStates.includes(r.status)
  )
    found.push(
      ...stepActions(r, data, hidden).actions.identify.map((a) => ({
        ...a,
        key: "identify-" + a.key,
        title: "Serial number: " + a.title.toLowerCase(),
      })),
    );
  if (r.status === "NEW")
    found.push({
      key: "edit",
      title: "Edit contact and problem",
      help: "Possible until an engineer is assigned.",
      button: "Save changes",
      command,
      hidden: { ...hidden, action: "edit" },
      fields: detailFields(r.details as Json),
    });
  if (r.unit && r.identification === "Linked")
    found.push({
      key: "repeat",
      title: "Register a repeat complaint",
      help: "A new fault on the same product, linked to this case.",
      button: "Register repeat complaint",
      command,
      hidden: {
        action: "create",
        // The app replaces this with its own key, so a retry cannot register twice.
        requestId: "",
        previous: r.reference,
        fromHistory: "yes",
        customerId: r.customerId ?? "",
        plantId: r.plantId,
        mode: "existing",
        unitId: r.unitId ?? "",
        serial: r.unit.serialCanonical,
        dealerId: r.dealerId ?? "",
        zoneId: original.zoneId ?? "",
        ...(r.creatorId && { stateId: original.stateId ?? "" }),
      },
      fields: [
        field("complaintDate", "Complaint date", "date", {
          ...need,
          value: today,
          max: today,
        }),
        field("source", "How did it reach you?", "select", {
          ...need,
          options: list(sources),
        }),
        ...(r.creatorId
          ? []
          : [
              field("stateId", "State", "select", {
                ...need,
                options: pick(data.statesForRepeat),
              }),
            ]),
        ...detailFields({
          ...(r.details as Json),
          issue: "",
          description: "",
          remarks: "",
        }),
      ],
    });
  if (r.status === "DISPATCHED")
    found.push(
      settle(
        hidden,
        "Settle a lost shipment",
        "The product will not reach the customer.",
      ),
    );
  if (engineer?.mail && ["SKIPPED", "FAILED"].includes(engineer.mail.status))
    found.push({
      key: "recover",
      title: "Send the assignment email again",
      help: "It was not sent. Check the engineer’s address under Employees first.",
      button: "Send the email again",
      command,
      hidden: { ...hidden, action: "recover", assignmentId: engineer.id },
      fields: [],
    });
  if (data.customer?.path && data.customer.contacts.length)
    found.push({
      key: "tracking",
      title: "Email the tracking link",
      help:
        "To " +
        data.customer.contacts.map((c) => c.address).join(" and ") +
        ".",
      button: "Send link",
      command,
      hidden: { id: r.id, action: "tracking" },
      fields: [],
    });
  if (cancellable.includes(r.status))
    found.push({
      key: "cancel",
      title: "Cancel the complaint",
      help: "Duplicate, withdrawn or registered by mistake.",
      button: "Cancel complaint",
      danger: true,
      command,
      hidden: { ...hidden, action: "cancel" },
      fields: [
        field("remarks", "Why is it cancelled?", "select", {
          ...need,
          options: list(cancellations),
        }),
        field("reason", "Details", "multiline", long),
      ],
    });
  return found;
}
function customerSection(d: NonNullable<Data["customer"]>): Section[] {
  const origin = process.env.APP_URL ?? "";
  const link = (path: string | null) =>
    path && URL.canParse(path, origin) ? new URL(path, origin).href : null;
  const track = link(d.path),
    rate = d.rating ? null : link(d.ratePath);
  const items: Fact[] = [
    ...(d.rating
      ? facts({
          Rating: d.rating.score + " of 5, " + scores[d.rating.score - 1],
          Comment: d.rating.comment,
        })
      : []),
    ...(track
      ? [
          {
            label: "Tracking link",
            value: "Share with the customer",
            link: track,
          },
        ]
      : []),
    ...(rate
      ? [{ label: "Rating link", value: "Share with the customer", link: rate }]
      : []),
  ];
  return items.length || d.messages.length
    ? [
        {
          key: "customer",
          title: "Customer updates",
          facts: items,
          events: d.messages.slice(0, 20).map((m) => ({
            key: m.id,
            at: (m.sentAt ?? m.createdAt).toISOString(),
            title:
              messageNames[m.kind] +
              (m.status === "SENT"
                ? " sent"
                : ["FAILED", "SKIPPED"].includes(m.status)
                  ? " not sent"
                  : " waiting"),
            text:
              m.address +
              (m.lastError
                ? ". " + (messageProblems[m.lastError] ?? "Not sent.")
                : ""),
          })),
        },
      ]
    : [];
}
async function decision(token: string, requestId: string) {
  const data = await approvals(token, { id: requestId });
  const r = data.record;
  if (!r) return null;
  const c = r.complaint,
    v = r.visit,
    a = c.assignments.at(0);
  const open = c.status === "RTP_PENDING" && r.status === "PENDING";
  const hidden = a && {
    id: c.id,
    assignmentId: a.id,
    version: String(c.version),
    requestId: r.id,
  };
  const reviewed = field(
    "reviewed",
    "I read the visit report and the reason",
    "check",
    need,
  );
  const actions: Action[] =
    open && data.canDecide && hidden
      ? [
          {
            key: "approve",
            title: "Approve",
            help: "The Plant Team arranges pickup or drop-off.",
            button: "Approve plant repair",
            command: "rtp",
            hidden: { ...hidden, action: "approve" },
            fields: [
              field(
                "notes",
                "Note for the Plant Team (optional)",
                "multiline",
                {
                  maxLength: 2000,
                },
              ),
              reviewed,
            ],
          },
          {
            key: "reject",
            title: "Reject",
            help: "The engineer arranges another visit.",
            button: "Reject request",
            danger: true,
            command: "rtp",
            hidden: { ...hidden, action: "reject" },
            fields: [
              field(
                "notes",
                "Why not? The engineer will read this.",
                "multiline",
                { ...need, maxLength: 2000 },
              ),
              reviewed,
            ],
          },
        ]
      : [];
  return {
    actions,
    notice: data.review
      ? "The serial number is not confirmed yet. You can approve now. It is checked again when the product reaches the plant."
      : null,
    section: {
      key: "request",
      title: "Plant repair request",
      facts: facts({
        "Why plant repair": r.reason,
        "What the engineer found": v.findings,
        "Work already done": v.repair,
        Condition: v.condition,
        "Reported problem": v.problem,
        "Visit remarks": v.remarks,
        "Serial on the product": v.observedSerial || "Not read",
        "Serial on our record":
          c.unit?.plantId === c.plantId
            ? c.unit.serialCanonical
            : "Not linked yet",
        Visit:
          v.actualDate &&
          dateLabel(v.actualDate) + " by " + v.assignment.engineer.displayName,
        "Request remarks": r.remarks !== v.remarks && r.remarks,
      }),
    } satisfies Section,
  };
}
export async function adminCase(token: string, id: string): Promise<Case> {
  const data = await complaints(token, { id });
  const r = data.record;
  if (!r || !data.room) throw new Missing();
  const { global, now, known, models, requests } = data;
  const work = data.works.get(r.id)!;
  const d = r.details as Json,
    original = r.original as Json;
  const hidden = { id: r.id, version: String(r.version) };
  const mine = !global && work.step?.owner === "Admin";
  const pending = requests.find((q) => q.status === "PENDING");
  const review =
    work.step?.key === "approve" && pending
      ? await decision(token, pending.id)
      : null;
  const approved = requests.find((q) => q.status === "APPROVED");
  const needsModel = global && r.identification === "Pending model";
  const actions = needsModel
    ? [
        {
          key: "model",
          title: "Choose the product model",
          help:
            "Reported as “" +
            (r.reportedModel || "not known") +
            "”." +
            (r.catalogRequest ? " Note: " + r.catalogRequest : ""),
          button: "Save model",
          command: "complaints" as const,
          hidden: { ...hidden, action: "identify" },
          fields: [
            field("modelId", "Model", "select", {
              ...need,
              options: pick(models),
              hint: "Missing from the list? Add it under Product models first.",
            }),
          ],
        },
      ]
    : !mine || !work.step
      ? []
      : review
        ? review.actions
        : (stepActions(r, data, hidden).actions[work.step.key] ?? []);
  const checks = ["identify", "serial"].includes(work.step?.key ?? "");
  const { state, zone } = original;
  return {
    desk: "Admin",
    version: r.version,
    work: item(work, now, "Admin", { closure: r.closures[0] }),
    phases: phases(r.status, !!approved, r.closures[0]?.outcome),
    mine: mine || needsModel,
    notice:
      review?.notice ??
      (checks && known
        ? "On our record: " +
          (known.unit ?? "not linked yet") +
          ". Seen on the product: " +
          (known.observed ?? "not read yet") +
          "."
        : null),
    question: actions.length > 1 ? "What do you want to do?" : null,
    actions,
    other: global ? [] : otherActions(r, data, hidden),
    visit: null,
    contact: {
      phone: d.phone || null,
      email: d.email || null,
      address:
        [d.address, d.city, state, d.postalCode].filter(Boolean).join(", ") ||
        null,
    },
    facts: facts({
      Problem: d.issue,
      Description: d.description !== d.issue && d.description,
      Engineer:
        r.assignments.find((a) => !a.endedAt)?.engineer.displayName ??
        "Not assigned yet",
      Product: r.model
        ? r.model.name + " (" + r.model.code + ")"
        : r.reportedModel,
      "Serial number":
        r.unit?.serialCanonical ??
        (r.reportedSerial
          ? r.reportedSerial + " (reported, not linked)"
          : "Not known yet"),
      Customer: r.customer && r.customer.name + " (" + r.customer.code + ")",
      Registered: stamp(r.registeredAt) + ", " + r.source,
      Plant: r.plant.name,
      Dealer: r.dealerCode,
      Zone: zone,
      "SAP invoice": d.invoiceRef,
      "Purchase date": d.purchaseDate && dateLabel(d.purchaseDate),
      Remarks: d.remarks,
    }),
    room: room(data.room),
    sections: [
      ...(review ? [review.section] : []),
      ...visitSection(data.visits),
      ...rtpHistory(requests),
      ...(data.customer ? customerSection(data.customer) : []),
      ...caseHistory(r, data.panel),
      ...(r.creatorId
        ? []
        : [
            {
              key: "dealer",
              title: "What the dealer sent",
              facts: facts({
                Customer: original.name,
                Phone: original.phone,
                Email: original.email,
                Address: original.address,
                City: original.city,
                Model: original.model,
                "Serial number": original.serial,
                Description: original.description,
                Remarks: original.remarks,
              }),
            },
          ]),
    ],
    tags: [
      ...(activeKinds.includes(r.escalations[0]?.kind ?? "")
        ? ["Escalated"]
        : []),
      ...(r.previous ? ["Repeat of " + r.previous.reference] : []),
    ],
    links: [
      ...(approved
        ? [
            {
              title: "Return, repair and shipment",
              desk: "Team" as const,
              id: approved.id,
            },
          ]
        : []),
      ...r.repeats.map((c) => ({
        title: "Repeat complaint " + c.reference,
        desk: "Admin" as const,
        id: c.id,
      })),
    ],
  };
}
export async function intakeOptions(token: string): Promise<IntakeOptions> {
  const { form } = await complaints(token, { new: "1" });
  if (!form) throw new Missing();
  return {
    today: plantDay(new Date()),
    plants: pick(form.plants),
    models: pick(form.models),
    states: pick(form.states),
    zones: pick(form.zones),
    dealers: form.dealers.map((d) => ({
      value: d.id,
      label: d.name + " (" + d.code + ")",
      plantId: d.plantId,
    })),
    sources: list(sources),
  };
}
export const complaintFilters = {
  sources: list(sources),
  identification: list(states),
};
