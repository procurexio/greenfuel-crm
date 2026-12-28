import { Paged } from "@/components/ui/paged";
import type { ReactNode } from "react";
import { activeKinds, delayed } from "../sla/clock";
import { VerifyCustomer, VerifyProduct } from "../dealer-intake/verification";
import {
  AgainForm,
  CancelForm,
  CloseForm,
  IdentityForms,
  RepairDecision,
  ReopenForm,
  SettleForm,
} from "../decisions/forms";
import { names as decisions } from "../decisions/schemas";
import { cancellable, identityStates } from "./identity";
import { assignedStates, labels } from "../field-visits/schemas";
import { VisitHistory } from "../field-visits/history";
import { AssignForm, MailRetry } from "../assignments/panel";
import { CaseRoom } from "../cases/room";
import { Papers } from "../print/links";
import { CustomerPanel } from "../tracking/panel";
import { CaseHeader } from "../journey/case-header";
import { NextPanel } from "../journey/progress";
import { ownerName } from "../journey/steps";
import { Badge } from "@/components/ui/badge";
import { ActionPicker } from "@/components/ui/action-picker";
import {
  Empty,
  Facts,
  Fold,
  Panel,
  Timeline,
  type Event,
} from "@/components/ui/panel";
import { Pager } from "@/components/ui/list";
import { dateLabel, stamp } from "@/lib/time";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { AdminForm } from "../admin/components/form";
import { save } from "@/app/complaints/actions";
import type { Listing } from "./repository";
import { Age } from "./age";
import { sources, states } from "./schemas";
import { Choices, Register, Fields } from "./form";
type Row = NonNullable<Listing["record"]>;
type Option = {
  key: string;
  title: string;
  help?: string;
  content: ReactNode;
};
function Escalation({ row: r, open }: { row: Row; open: boolean }) {
  return (
    <AdminForm action={save} label={open ? "Save update" : "Raise escalation"}>
      {Object.entries({
        id: r.id,
        version: r.version,
        action: "escalate",
        ...(!open && { kind: "raise" }),
      }).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {open && (
        <label>
          Update
          <select name="kind">
            <option value="follow">Follow-up, still open</option>
            <option value="resolve">Solved, end the escalation</option>
          </select>
        </label>
      )}
      <label>
        {open ? "What happened?" : "Why does this case need attention?"}
        <textarea required maxLength={1500} name="remarks" rows={2} />
      </label>
    </AdminForm>
  );
}
function Repeat({
  row: r,
  today,
  choices,
}: {
  row: Row;
  today: string;
  choices: Listing["statesForRepeat"];
}) {
  const original = r.original as Record<string, string>;
  return (
    <AdminForm action={save} label="Register repeat complaint">
      <p className="hint">
        Starts a new complaint for the same customer and product, linked to this
        one.
      </p>
      {Object.entries({
        action: "create",
        requestId: randomUUID(),
        previous: r.reference,
        fromHistory: "yes",
        customerId: r.customerId,
        plantId: r.plantId,
        mode: "existing",
        unitId: r.unitId,
        serial: r.unit?.serialCanonical,
        dealerId: r.dealerId,
        ...(r.creatorId && { stateId: original.stateId }),
        zoneId: original.zoneId,
      }).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value ?? ""} />
      ))}
      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          Complaint date
          <input
            type="date"
            name="complaintDate"
            required
            defaultValue={today}
            max={today}
          />
        </label>
        <label>
          How did it reach you?
          <select name="source" defaultValue="" required>
            <option value="">Select source</option>
            {sources.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        {!r.creatorId && (
          <label>
            State
            <select required name="stateId" defaultValue="">
              <option value="">Select state</option>
              <Choices items={choices} />
            </select>
          </label>
        )}
      </div>
      <Fields
        data={{
          ...(r.details as Record<string, string>),
          issue: "",
          description: "",
          remarks: "",
        }}
      />
    </AdminForm>
  );
}
function events(r: Row, panel: Listing["panel"]): Event[] {
  const kinds: Record<string, string> = {
    raise: "Escalation raised",
    resolve: "Escalation solved",
    follow: "Escalation follow-up",
    closure: "Escalation ended",
  };
  const closing: Record<string, string> = {
    RESOLVED: "Complaint closed",
    CANCELLED: "Complaint cancelled",
    SETTLED: "Complaint settled without return",
  };
  const say = (...text: (string | null | undefined)[]) => {
    const body = text.filter(Boolean).join(". ");
    return body ? <p className="mt-1 whitespace-pre-wrap">{body}</p> : null;
  };
  const at = (date: Date) => ({ at: date, when: stamp(date) });
  return [
    ...r.history
      // Work notes and parts keep the same status, so show each change once.
      .filter(
        (h, i, all) => h.status !== "CLOSED" && h.status !== all[i - 1]?.status,
      )
      .map((h) => ({
        key: h.id,
        ...at(h.occurredAt),
        title: labels[h.status],
      })),
    ...(panel?.history ?? []).map((h) => ({
      key: h.id,
      ...at(h.assignedAt),
      by: "by " + h.dispatcher.displayName,
      title: "Given to " + h.engineer.displayName,
      body: say(h.reason),
    })),
    ...r.decisions.map((d) => ({
      key: d.id,
      ...at(d.recordedAt),
      by: d.actor.displayName,
      title: decisions[d.kind],
      body: say(
        d.reason,
        d.kind === "serial.link" && d.previousSerial
          ? "Earlier serial: " + d.previousSerial
          : null,
      ),
    })),
    ...r.escalations.map((e) => ({
      key: e.id,
      ...at(e.recordedAt),
      by: e.actor.displayName,
      title: kinds[e.kind],
      body: say(e.remarks),
    })),
    ...r.closures.map((e) => ({
      key: e.id,
      ...at(e.recordedAt),
      by: e.actor.displayName,
      title: e.reopened ? "Complaint reopened" : closing[e.outcome],
      body: say(e.reason, e.remarks),
    })),
  ];
}
function Case({ data, row: r }: { data: Listing; row: Row }) {
  const { global, now, today, known, models, panel, visits, requests } = data;
  const work = data.works.get(r.id)!;
  const { step } = work;
  const { state, zone, ...original } = r.original as Record<string, string>;
  const details = r.details as Record<string, string | null>;
  const target = { id: r.id, version: r.version };
  const mine = !global && step?.owner === "Admin";
  const open = activeKinds.includes(r.escalations[0]?.kind ?? "");
  const engineer = panel?.history.find((h) => !h.endedAt);
  const approved = requests.find((q) => q.status === "APPROVED");
  const late = r.status !== "CLOSED" && delayed(r.registeredAt, now);
  const identity = known && (
    <IdentityForms
      key={r.version}
      target={target}
      known={known}
      models={models}
      modelId={r.modelId}
    />
  );
  const act: Record<string, ReactNode> = {
    customer: <VerifyCustomer row={r} />,
    product: (
      <VerifyProduct
        row={r}
        observed={r.status === "FOLLOW_UP" ? (known?.observed ?? null) : null}
        panel={panel}
      />
    ),
    assign: panel && (
      <AssignForm {...target} transfer={false} choices={panel.choices} />
    ),
    approve: requests[0] && (
      <Link
        className="primary justify-self-start"
        href={"/complaints/rtp?id=" + requests[0].id}
      >
        Review request
      </Link>
    ),
    identify: identity,
    serial: identity,
    "repair-decision": <RepairDecision target={target} />,
    close:
      r.status === "RESOLVED_SITE" ? (
        <ActionPicker
          ask
          label="Is the case finished?"
          options={[
            {
              key: "close",
              title: "Yes, close it",
              help: "The time taken is saved.",
              content: <CloseForm target={target} />,
            },
            {
              key: "again",
              title: "No, it needs another visit",
              help: "The engineer arranges a new visit.",
              content: <AgainForm target={target} />,
            },
          ]}
        />
      ) : (
        <CloseForm target={target} />
      ),
  };
  const other: Option[] = global
    ? []
    : [
        ...(r.status === "CLOSED"
          ? [
              {
                key: "reopen",
                title: "Reopen",
                help: "It was closed too early.",
                content: <ReopenForm target={target} />,
              },
            ]
          : []),
        ...(late
          ? [
              {
                key: "escalate",
                title: open ? "Update the escalation" : "Raise an escalation",
                help: open
                  ? "Add a follow-up or mark it solved."
                  : "This case is overdue.",
                content: <Escalation row={r} open={open} />,
              },
            ]
          : []),
        ...(engineer && panel
          ? [
              {
                key: "transfer",
                title: "Change the engineer",
                help: "Now with " + engineer.engineer.displayName + ".",
                content: (
                  <AssignForm {...target} transfer choices={panel.choices} />
                ),
              },
            ]
          : []),
        ...(identity &&
        step?.owner !== "Admin" &&
        r.customerId &&
        !known.verified &&
        (r.creatorId || r.unitId) &&
        (r.unitId ? known.open.length > 0 : true) &&
        identityStates.includes(r.status)
          ? [
              {
                key: "identify",
                title: r.unitId
                  ? "Check the serial number"
                  : "Identify the product",
                help: "Needed before the case can be closed.",
                content: identity,
              },
            ]
          : []),
        ...(r.status === "NEW"
          ? [
              {
                key: "edit",
                title: "Edit contact and problem",
                help: "Possible until an engineer is assigned.",
                content: (
                  <AdminForm action={save} label="Save changes">
                    {Object.entries({ ...target, action: "edit" }).map(
                      ([k, v]) => (
                        <input key={k} type="hidden" name={k} value={v} />
                      ),
                    )}
                    <Fields data={details} />
                  </AdminForm>
                ),
              },
            ]
          : []),
        ...(r.unit && r.identification === "Linked"
          ? [
              {
                key: "repeat",
                title: "Register a repeat complaint",
                help: "A new fault on the same product.",
                content: (
                  <Repeat
                    row={r}
                    today={today}
                    choices={data.statesForRepeat}
                  />
                ),
              },
            ]
          : []),
        ...(r.status === "DISPATCHED"
          ? [
              {
                key: "settle",
                title: "Settle a lost shipment",
                help: "The product will not reach the customer.",
                content: <SettleForm target={target} />,
              },
            ]
          : []),
        ...(cancellable.includes(r.status)
          ? [
              {
                key: "cancel",
                title: "Cancel the complaint",
                help: "Duplicate, withdrawn or registered by mistake.",
                content: <CancelForm target={target} />,
              },
            ]
          : []),
      ];
  return (
    <>
      <CaseHeader
        work={work}
        now={now}
        approved={!!approved}
        back={{ href: "/complaints", title: "All complaints" }}
        closed={r.closures[0]}
      >
        {open && <Badge tone="bad">Escalated</Badge>}
        {r.previous && <Badge>Repeat of {r.previous.reference}</Badge>}
      </CaseHeader>
      <NextPanel key={r.version} step={step} mine={mine}>
        {mine && step && act[step.key]}
      </NextPanel>
      {global && r.identification === "Pending model" && (
        <Panel title="Choose the product model">
          <p className="hint">
            Reported as “{r.reportedModel || "not known"}”.
            {r.catalogRequest && " Note from the plant: " + r.catalogRequest}
          </p>
          <AdminForm action={save} label="Save model">
            {Object.entries({ ...target, action: "identify" }).map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
            <label>
              Model
              <span className="hint">
                Missing from the list? Add it under Product models first.
              </span>
              <select name="modelId" required defaultValue="">
                <option value="">Select model</option>
                <Choices items={models} />
              </select>
            </label>
          </AdminForm>
        </Panel>
      )}
      <Panel
        title="Customer and problem"
        aside={
          details.phone && (
            <a
              className="secondary"
              href={"tel:" + details.phone.replace(/[^\d+]/g, "")}
            >
              Call {details.phone}
            </a>
          )
        }
      >
        <Facts
          data={{
            Problem: details.issue,
            Description:
              details.description === details.issue
                ? null
                : details.description,
            Address: [details.address, details.city, state, details.postalCode]
              .filter(Boolean)
              .join(", "),
            Email: details.email,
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
            Registered: stamp(r.registeredAt) + ", " + r.source,
            Dealer: r.dealerCode,
            Zone: zone,
            "SAP invoice": details.invoiceRef,
            "Purchase date":
              details.purchaseDate && dateLabel(details.purchaseDate),
            Remarks: details.remarks,
          }}
        />
      </Panel>
      {data.customer && (
        <CustomerPanel id={r.id} data={data.customer} canSend={!global} />
      )}
      {data.room && <CaseRoom room={data.room} />}
      <Papers
        id={r.id}
        kinds={[
          "job",
          ...(work.facts.grn ? (["grn"] as const) : []),
          ...(work.facts.dc ? (["challan"] as const) : []),
        ]}
      />
      {other.length > 0 && (
        <Fold title="Other actions" key={"other" + r.version}>
          {other.length === 1 && (
            <p className="font-semibold">{other[0].title}</p>
          )}
          <ActionPicker ask label="What do you want to do?" options={other} />
        </Fold>
      )}
      {visits.length > 0 && (
        <Fold title="Engineer visits" note={visits.length}>
          <VisitHistory events={visits} />
        </Fold>
      )}
      {approved && (
        <Link
          href={"/returns?id=" + approved.id}
          className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border bg-card px-4 font-semibold hover:border-primary hover:text-primary sm:px-6"
        >
          Return, repair and shipment
          <span aria-hidden>→</span>
        </Link>
      )}
      <Fold title="Case history">
        <Timeline events={events(r, panel)} />
      </Fold>
      {!r.creatorId && (
        <Fold title="What the dealer sent" note={r.dealerCode}>
          <Facts
            data={{
              Customer: original.name,
              Phone: original.phone,
              Email: original.email,
              Address: original.address,
              City: original.city,
              Model: original.model,
              "Serial number": original.serial,
              Description: original.description,
              Remarks: original.remarks,
              "Sent by": original.method,
            }}
          />
        </Fold>
      )}
      {r.repeats.length > 0 && (
        <Paged as="div" label="Repeat complaints" className="grid gap-2">
          {r.repeats.map((child) => (
            <Link
              className="font-semibold text-primary hover:underline"
              href={"/complaints?id=" + child.id}
              key={child.id}
            >
              Repeat complaint {child.reference}
            </Link>
          ))}
        </Paged>
      )}
      {!global &&
        engineer?.mail &&
        ["SKIPPED", "FAILED"].includes(engineer.mail.status) && (
          <Fold title="Assignment email was not sent">
            <MailRetry {...target} assignmentId={engineer.id} />
          </Fold>
        )}
    </>
  );
}
export function ComplaintView(data: Listing) {
  const { f, now, record, global, form, plants, rows, more, works } = data;
  if (f.id && !record) notFound();
  if (record) return <Case data={data} row={record} />;
  if (form)
    return (
      <>
        <Link
          href="/complaints"
          className="justify-self-start text-sm font-semibold text-primary hover:underline"
        >
          ← All complaints
        </Link>
        <Panel className="sm:p-8">
          <h2 className="text-2xl font-semibold tracking-tight">
            Register a complaint
          </h2>
          <Register
            options={form}
            requestId={randomUUID()}
            today={data.today}
          />
        </Panel>
      </>
    );
  const link = (page: number) =>
    "/complaints?" +
    new URLSearchParams({
      q: f.q,
      plantId: f.plantId,
      portal: f.portal,
      status: f.status,
      source: f.source,
      identification: f.identification,
      page: String(page),
    });
  const extra = [f.plantId, f.source, f.identification, f.portal].filter(
    Boolean,
  ).length;
  return (
    <>
      {!global && (
        <Link className="primary sm:justify-self-end" href="/complaints?new=1">
          Register complaint
        </Link>
      )}
      <form
        action="/complaints"
        className="grid gap-3 sm:grid-cols-[1fr_15rem_auto] sm:items-end"
      >
        <label>
          Search
          <input
            type="search"
            name="q"
            defaultValue={f.q}
            maxLength={128}
            placeholder="Customer, reference, dealer, model or serial"
          />
        </label>
        <label>
          Stage
          <select name="status" defaultValue={f.status}>
            <option value="">All complaints</option>
            <option value="ACTIVE">Open</option>
            <option value="PENDING_CLOSURE">Waiting to be closed</option>
            <option value="REOPENED">Reopened</option>
            <option value="REPEATS">Repeat complaints</option>
            <option value="NEW">Not assigned</option>
            {assignedStates.map((s) => (
              <option key={s} value={s}>
                {labels[s]}
              </option>
            ))}
          </select>
        </label>
        <button className="secondary">Search</button>
        <details open={extra > 0} className="sm:col-span-3">
          <summary className="inline-flex min-h-11 items-center text-sm font-semibold text-primary">
            More filters{extra ? " (" + extra + ")" : ""}
          </summary>
          <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label>
              Plant
              <select name="plantId" defaultValue={f.plantId}>
                <option value="">All plants</option>
                <Choices items={plants} />
              </select>
            </label>
            <label>
              Source
              <select name="source" defaultValue={f.source}>
                <option value="">All sources</option>
                {sources.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Product check
              <select name="identification" defaultValue={f.identification}>
                <option value="">All</option>
                {states.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Dealer form
              <select name="portal" defaultValue={f.portal}>
                <option value="">All channels</option>
                <option value="registered">Sent by dealers</option>
                <option value="unassigned">Sent by dealers, unassigned</option>
                <option value="customer">Customer not verified</option>
                <option value="product">Product not verified</option>
                <option value="catalog">Waiting for IT</option>
              </select>
            </label>
          </div>
        </details>
      </form>
      {rows.length ? (
        <ul className="min-w-0 divide-y rounded-2xl border bg-card">
          {rows.map((row) => {
            const work = works.get(row.id)!;
            const closed = row.closures[0];
            return (
              <li key={row.id}>
                <Link
                  className="grid min-w-0 gap-3 p-4 wrap-anywhere hover:bg-muted sm:grid-cols-[1.4fr_1fr_11.5rem] sm:items-center sm:gap-5 sm:px-5"
                  href={"/complaints?id=" + row.id}
                >
                  <div className="min-w-0">
                    <strong className="text-base">{row.customerName}</strong>
                    <p className="text-sm">
                      {work.issue}
                      <span className="text-muted-foreground">
                        {" "}
                        · {work.product || "Product not known"}
                      </span>
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {[
                        row.reference,
                        work.engineer ?? "Not assigned",
                        dateLabel(row.registeredAt),
                      ].join(" · ")}
                    </p>
                  </div>
                  <div className="min-w-0 text-sm">
                    <p className="font-medium">
                      {row.status === "CLOSED" && closed?.outcome !== "RESOLVED"
                        ? closed?.outcome === "CANCELLED"
                          ? "Cancelled"
                          : "Settled"
                        : labels[row.status]}
                    </p>
                    {work.step && (
                      <p className="text-muted-foreground">
                        Next: {ownerName[work.step.owner]}
                      </p>
                    )}
                  </div>
                  <span className="sm:text-right">
                    <Age
                      now={now}
                      at={row.registeredAt}
                      closed={row.status === "CLOSED" ? closed : undefined}
                    />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty title="No complaints found">
          Try another search or clear the filters.
        </Empty>
      )}
      <Pager page={f.page} more={more} link={link} />
    </>
  );
}
