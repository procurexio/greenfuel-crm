import { activeKinds, delayed } from "../sla/clock";
import { Verification } from "../dealer-intake/verification";
import { resolution } from "./resolution";
import { History as RtpHistory } from "../rtp/history";
import { assignedStates, labels } from "../field-visits/schemas";
import { VisitHistory } from "../field-visits/history";
import { AssignmentPanel } from "../assignments/panel";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { AdminForm } from "../admin/components/form";
import { save } from "@/app/complaints/actions";
import type { Listing } from "./repository";
import { Age } from "./age";
import { sources, states } from "./schemas";
import { Choices, Register, Fields } from "./form";
function Summary({ data }: { data: Record<string, string | null> }) {
  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      {Object.entries(data)
        .filter(([, v]) => v)
        .map(([key, value]) => (
          <div key={key}>
            <dt className="text-sm text-muted-foreground">
              {key
                .replace(/([A-Z])/g, " $1")
                .replace(/^./, (c) => c.toUpperCase())}
            </dt>
            <dd className="whitespace-pre-wrap">{value}</dd>
          </div>
        ))}
    </dl>
  );
}
export function ComplaintView({
  f,
  now,
  record: r,
  statesForRepeat,
  global,
  models,
  form,
  plants,
  rows,
  more,
  visits,
  requests,
  panel,
}: Listing) {
  if (f.id && !r) notFound();
  const back = (
    <Link href="/complaints" className="text-primary">
      ← All complaints
    </Link>
  );
  if (r) {
    const { state, zone, ...original } = r.original as Record<string, string>;
    const open = activeKinds.includes(r.escalations[0]?.kind ?? "");
    const current = r.details as Record<string, string | null>;
    const hidden = (
      <>
        <input type="hidden" name="id" value={r.id} />
        <input type="hidden" name="version" value={r.version} />
      </>
    );
    return (
      <>
        {back}
        <Card className="min-w-0 px-5 wrap-anywhere">
          <h2 className="text-xl font-semibold">{r.reference}</h2>
          <p>
            {labels[r.status]} ·{" "}
            <Age
              now={now}
              at={r.registeredAt}
              closed={r.status === "CLOSED" ? r.closures[0] : undefined}
            />{" "}
            · {r.identification}
          </p>
          <p>
            Engineer ·{" "}
            {r.assignments.find((a) => !a.endedAt)?.engineer.displayName}
          </p>
          {!panel && r.assignments.length > 0 && (
            <details>
              <summary>Assignment history</summary>
              {r.assignments.map((a) => (
                <p key={a.assignedAt.toISOString()}>
                  {a.engineer.displayName} · {a.assignedAt.toISOString()}{" "}
                  {a.endedAt && " – " + a.endedAt.toISOString()}
                </p>
              ))}
            </details>
          )}
          {(r.escalations.length > 0 ||
            (!global &&
              r.status !== "CLOSED" &&
              delayed(r.registeredAt, now))) && (
            <section className="space-y-3 border-y py-4">
              <h3 className="font-semibold">
                Escalation{" "}
                {open ? "· Open" : r.escalations.length ? "· Ended" : ""}
              </h3>
              {!global &&
                r.status !== "CLOSED" &&
                delayed(r.registeredAt, now) && (
                  <AdminForm
                    action={save}
                    label={open ? "Record update" : "Raise escalation"}
                  >
                    {hidden}
                    <input type="hidden" name="action" value="escalate" />
                    {open ? (
                      <label>
                        Action
                        <select name="kind">
                          <option value="follow">Follow up</option>
                          <option value="resolve">Resolve escalation</option>
                        </select>
                      </label>
                    ) : (
                      <input type="hidden" name="kind" value="raise" />
                    )}
                    <label>
                      {open
                        ? "Follow-up or resolution notes"
                        : "Reason for escalation"}
                      <textarea required maxLength={1500} name="remarks" />
                    </label>
                  </AdminForm>
                )}
              {r.escalations.map((e) => (
                <div key={e.id}>
                  <strong>
                    {
                      (
                        {
                          raise: "Raised",
                          resolve: "Resolved",
                          follow: "Follow-up",
                          closure: "Complaint closed",
                        } as Record<string, string>
                      )[e.kind]
                    }
                  </strong>{" "}
                  · {e.actor.displayName} · {e.recordedAt.toISOString()}
                  <p className="whitespace-pre-wrap">{e.remarks}</p>
                </div>
              ))}
            </section>
          )}
          {r.requests.map((req) => (
            <Link
              key={req.id}
              href={
                (req.status === "APPROVED"
                  ? "/returns?id="
                  : "/complaints/rtp?id=") + req.id
              }
              className="text-primary"
            >
              {req.status === "APPROVED"
                ? "Return, repair and shipment history"
                : "RTP under review"}
            </Link>
          ))}
          {r.requests[0]?.challan?.plan?.dispatch?.delivery && (
            <p>
              Delivered ·{" "}
              {r.requests[0].challan.plan.dispatch.delivery.delivered
                .toISOString()
                .slice(0, 10)}
            </p>
          )}
          {resolution(r) && (
            <p>Resolution date · {resolution(r)?.toISOString().slice(0, 10)}</p>
          )}
          {r.closures.map((e) => (
            <section className="border-l-2 pl-3" key={e.id}>
              <strong>
                {e.reopened ? "Reopened" : "Closed"} · {labels[e.stage]} ·{" "}
                {e.actor.displayName}
              </strong>
              <p>
                {e.recordedAt.toISOString()} · {e.reason} · {e.remarks}
              </p>
              {!e.reopened && (
                <p>
                  <Age at={r.registeredAt} closed={e} />
                </p>
              )}
            </section>
          ))}
          {r.repeats.map((child) => (
            <Link
              className="text-primary"
              href={"/complaints?id=" + child.id}
              key={child.id}
            >
              Repeat · {child.reference}
            </Link>
          ))}
          {!global && (r.status === "CLOSED" || resolution(r)) && (
            <details key={r.version}>
              <summary className="cursor-pointer font-semibold">
                {r.status === "CLOSED"
                  ? "Reopen premature closure"
                  : "Close complaint"}
              </summary>
              <AdminForm
                action={save}
                label={r.status === "CLOSED" ? "Reopen" : "Close complaint"}
                confirm="Confirm this review decision?"
              >
                {hidden}
                <input
                  type="hidden"
                  name="action"
                  value={r.status === "CLOSED" ? "reopen" : "close"}
                />
                <label>
                  Reason or resolution summary
                  <textarea required name="reason" />
                </label>
                <label>
                  Remarks
                  <textarea name="remarks" required={r.status !== "CLOSED"} />
                </label>
              </AdminForm>
            </details>
          )}
          {!global && r.unit && r.identification === "Linked" && (
            <details>
              <summary className="cursor-pointer font-semibold">
                Register repeat complaint
              </summary>
              <AdminForm
                action={save}
                label="Register repeat complaint"
                confirm="Start a separate complaint with a new SLA clock?"
              >
                {Object.entries({
                  action: "create",
                  requestId: randomUUID(),
                  previous: r.reference,
                  fromHistory: "yes",
                  customerId: r.customerId,
                  plantId: r.plantId,
                  mode: "existing",
                  unitId: r.unitId,
                  serial: r.unit.serialCanonical,
                  dealerId: r.dealerId,
                  ...(r.creatorId && { stateId: original.stateId }),
                  zoneId: original.zoneId,
                }).map(([name, value]) => (
                  <input
                    key={name}
                    type="hidden"
                    name={name}
                    value={value ?? ""}
                  />
                ))}
                {!r.creatorId && (
                  <label>
                    Service state
                    <select required name="stateId" defaultValue="">
                      <option value="">Choose state</option>
                      <Choices items={statesForRepeat} />
                    </select>
                  </label>
                )}
                <p>
                  {r.customerName} · {r.unit.serialCanonical} · {state}
                </p>
                <label>
                  New complaint date
                  <input type="date" name="complaintDate" required />
                </label>
                <label>
                  Source
                  <select name="source" defaultValue="" required>
                    <option value="">Select source</option>
                    {sources.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <Fields
                  data={{ ...current, issue: "", description: "", remarks: "" }}
                />
              </AdminForm>
            </details>
          )}
          {!r.creatorId && <Verification row={r} global={global} />}
          {panel && (
            <AssignmentPanel
              key={r.version}
              panel={panel}
              global={global}
              id={r.id}
              version={r.version}
            />
          )}
          <Summary
            data={{
              customer: r.customerName,
              plant: r.plant.name,
              source: r.source,
              complaintDate: r.complaintDate.toISOString().slice(0, 10),
              registered: r.registeredAt.toISOString(),
              state,
              zone,
              dealer: r.dealerCode,
              reportedModel: r.reportedModel,
              serial: r.reportedSerial || "Unknown",
              catalogModel: r.model && r.model.code + " · " + r.model.name,
              previous: r.previous?.reference ?? null,
              ...current,
            }}
          />
          <RtpHistory requests={requests} admin />
          <VisitHistory
            events={visits}
            registered={
              r.unit?.plantId === r.plantId ? r.unit.serialCanonical : null
            }
            reported={r.reportedSerial}
          />
          <details>
            <summary className="cursor-pointer font-semibold">
              Original intake
            </summary>
            <Summary
              data={{ ...original, state, zone, stateId: null, zoneId: null }}
            />
          </details>
          <h3 className="font-semibold">Status history</h3>
          {r.history.map((h) => (
            <p key={h.id}>
              {labels[h.status]} · {h.occurredAt.toISOString()}
            </p>
          ))}
          {global && r.identification === "Pending model" && (
            <AdminForm action={save} label="Associate approved model">
              {hidden}
              <input type="hidden" name="action" value="identify" />
              <label>
                IT catalog review
                <select name="modelId" required>
                  <option value="">Select approved model</option>
                  <Choices items={models} />
                </select>
              </label>
            </AdminForm>
          )}
          {!global && r.status === "NEW" && (
            <details>
              <summary className="cursor-pointer font-semibold text-primary">
                Edit contact, billing and issue
              </summary>
              <AdminForm action={save} label="Save changes">
                {hidden}
                <input type="hidden" name="action" value="edit" />
                <Fields data={current} />
              </AdminForm>
            </details>
          )}
        </Card>
      </>
    );
  }
  if (form)
    return (
      <>
        {back}
        <Card className="min-w-0 px-5">
          <h2 className="text-xl font-semibold">Register complaint</h2>
          <Register options={form} requestId={randomUUID()} />
        </Card>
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
  return (
    <Card className="min-w-0 px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Complaint register</h2>
        {!global && (
          <Link className="primary" href="/complaints?new=1">
            + Register complaint
          </Link>
        )}
      </div>
      <form className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="sm:col-span-2">
          Search
          <input
            name="q"
            defaultValue={f.q}
            placeholder="Reference, dealer, customer, model or serial"
          />
        </label>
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
          Identification
          <select name="identification" defaultValue={f.identification}>
            <option value="">All products</option>
            {states.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Dealer portal
          <select name="portal" defaultValue={f.portal}>
            <option value="">All channels</option>
            <option value="registered">Registered dealer submissions</option>
            <option value="unassigned">Unassigned dealer submissions</option>
            <option value="customer">Pending customer verification</option>
            <option value="product">Pending product verification</option>
            <option value="catalog">IT catalog requests</option>
          </select>
        </label>
        <label>
          Complaint status
          <select name="status" defaultValue={f.status}>
            <option value="">All complaints</option>
            <option value="ACTIVE">Active complaints</option>
            <option value="PENDING_CLOSURE">Pending closure</option>
            <option value="REOPENED">Reopened complaints</option>
            <option value="REPEATS">Repeat complaints</option>
            <option value="NEW">Unassigned</option>
            {assignedStates.map((s) => (
              <option key={s} value={s}>
                {labels[s]}
              </option>
            ))}
          </select>
        </label>
        <button className="secondary">Apply filters</button>
      </form>
      <div className="divide-y">
        {rows.map((row) => (
          <Link
            className="grid gap-3 py-4 wrap-anywhere hover:bg-muted sm:grid-cols-3"
            key={row.id}
            href={"/complaints?id=" + row.id}
          >
            <div>
              <strong className="text-primary">{row.reference}</strong>
              <p>{row.customerName}</p>
              {!row.creatorId && (
                <p>
                  Dealer {row.dealerCode}{" "}
                  {!row.customerId && " · Pending customer verification"}
                </p>
              )}
              <p>{row.plant.name}</p>
              <p className="text-sm font-semibold">
                {row.assignments.find((a) => !a.endedAt)?.engineer
                  .displayName ?? "Unassigned"}
              </p>
            </div>
            <div>
              {row.reportedModel}
              <p className="whitespace-pre-wrap font-mono">
                {row.reportedSerial || "Serial unknown"}
              </p>
              {row.identification}
            </div>
            <div>
              {row.complaintDate.toISOString().slice(0, 10)} · {row.source}
              <p>{labels[row.status]}</p>
              <p>Registered {row.registeredAt.toISOString().slice(0, 10)}</p>
              {resolution(row) && (
                <p>Resolved {resolution(row)?.toISOString().slice(0, 10)}</p>
              )}
              {row.status === "CLOSED" &&
                row.closures.slice(0, 1).map((e) => (
                  <p key={e.id}>
                    {labels[e.stage]} · {e.resolved.toISOString().slice(0, 10)}{" "}
                    · Closed {e.recordedAt.toISOString()} ·{" "}
                    {Math.floor(
                      (e.recordedAt.getTime() - row.registeredAt.getTime()) /
                        60000,
                    )}{" "}
                    minutes total
                  </p>
                ))}
              <Age
                now={now}
                at={row.registeredAt}
                closed={row.status === "CLOSED" ? row.closures[0] : undefined}
              />
            </div>
          </Link>
        ))}
        {!rows.length && <p>No complaints match this view.</p>}
      </div>
      <div className="flex items-center gap-4">
        {f.page > 1 && (
          <Link className="secondary" href={link(f.page - 1)}>
            Previous
          </Link>
        )}
        Page {f.page}
        {more && (
          <Link className="secondary" href={link(f.page + 1)}>
            Next
          </Link>
        )}
      </div>
    </Card>
  );
}
