import { Shipping } from "../dispatch/panel";
import { queues } from "../dispatch/schemas";
import { RepairPanel } from "../repairs/panel";
import { incomingStages } from "../repairs/schemas";
import { VisitHistory } from "../field-visits/history";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { cookieName } from "../auth/server/config";
import { viewer } from "../auth/server/viewer";
import { navigation } from "@/config/navigation";
import { Workspace } from "@/components/layout/workspace";
import { Card } from "@/components/ui/card";
import { Age } from "../complaints/age";
import { PreviousService } from "../field-visits/history";
import { returns } from "./repository";
import { options, choices, actions, stages } from "./schemas";
import { MovementForm } from "./form";
export async function Operations({
  input,
  incoming,
}: {
  input: unknown;
  incoming: boolean;
}) {
  const title = incoming ? "BRC Incoming" : "Plant Operations";
  const user = await viewer();
  if (!user) redirect("/login");
  if (!navigation(user).some((i) => i.title === title)) redirect("/");
  const {
    f,
    rows,
    now,
    challans,
    shippingIds,
    showShipping,
    more,
    manage,
    repair,
    monitor,
    history,
    visits,
    previous,
    team,
    brc,
  } = await returns((await cookies()).get(cookieName)!.value, input, incoming);
  if (f.id && !rows.length) notFound();
  const path = incoming ? "/incoming" : "/returns";
  const link = (page: number) =>
    path +
    "?" +
    new URLSearchParams({ page: String(page), stage: f.stage, q: f.q });
  return (
    <Workspace page={title}>
      {f.id ? (
        <Link className="text-primary" href={path}>
          ← {title}
        </Link>
      ) : (
        <Card className="px-5">
          <h2 className="text-lg font-semibold">
            {incoming ? "BRC / Repair Centre" : "Approved RTP requests"}
          </h2>
          <form className="grid gap-3 sm:grid-cols-3 sm:items-end">
            <label>
              Search
              <input
                name="q"
                defaultValue={f.q}
                placeholder={
                  showShipping
                    ? "Customer, serial, DC, courier or AWB"
                    : "Reference, customer or serial"
                }
              />
            </label>
            {
              <label>
                Queue
                <select name="stage" defaultValue={f.stage}>
                  <option value="">All stages</option>
                  {Object.entries({
                    ...(incoming ? incomingStages : choices),
                    ...(showShipping ? queues : {}),
                  }).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            }
            <button className="secondary">Apply filters</button>
          </form>
        </Card>
      )}
      {!rows.length && <p>No eligible products in this view.</p>}
      {rows.map((r) => {
        const c = r.complaint,
          d = c.details as Record<string, string>,
          events = r.movements;
        const gate = events.find((e) => e.kind === "gate"),
          grn = events.find((e) => e.kind === "grn"),
          plan = events.find((e) => e.kind === "plan"),
          mode = events[0]?.mode;
        const defaults = plan?.details as Record<string, string> | undefined;
        const address = [
          d.address,
          d.city,
          (c.original as Record<string, string>).state,
          d.postalCode,
        ]
          .filter(Boolean)
          .join(", ");
        const verified = gate?.verification === "Matched";
        return (
          <Card key={r.id} className="min-w-0 gap-3 px-5 wrap-anywhere">
            <div className="flex flex-wrap justify-between gap-2">
              <strong>
                {c.reference} · {c.plant.name}
              </strong>
              {c.status === "CLOSED" ? (
                `${c.closures[0]?.days}d · ${c.closures[0]?.band}`
              ) : (
                <Age at={c.registeredAt} />
              )}
            </div>
            <p className="font-semibold text-primary">
              {stages[c.status as keyof typeof stages]}{" "}
              {mode &&
                " · " + (mode === "pickup" ? "Pickup" : "Customer drop-off")}
            </p>
            <p>
              RTP {r.id} · Approved {r.decidedAt?.toISOString()}
            </p>
            <p>
              {c.customerName} · {c.model?.name ?? c.reportedModel} · Engineer{" "}
              {c.assignments[0]?.engineer.displayName}
            </p>
            {!incoming && (
              <p>
                {address} · {d.phone} {d.email}
              </p>
            )}
            <p className="whitespace-pre-wrap">
              Reported {c.reportedSerial || "unknown"} · Registered{" "}
              {c.unit?.serialCanonical || "none"} · Field{" "}
              {r.visit.observedSerial || "unknown"} · Gate{" "}
              {gate?.serial || "unavailable"}
            </p>
            {gate && !verified && (
              <strong className="text-amber-900">
                Pending verification · {gate.verification}. Plant Admin review
                required before handover.
              </strong>
            )}
            {incoming && (
              <p>
                Handover ·{" "}
                {events.find((e) => e.kind === "handover")?.reference} ·
                Condition ·{" "}
                {
                  (gate?.details as Record<string, string> | undefined)
                    ?.condition
                }
              </p>
            )}
            {gate && (
              <p>
                {gate.reference} · GRN {grn?.reference || "pending"}
              </p>
            )}
            {shippingIds.includes(r.id) &&
              ["READY_DISPATCH", "DISPATCHED", "DELIVERED", "CLOSED"].includes(
                c.status,
              ) && (
                <Shipping
                  row={r}
                  now={now}
                  detail={!!f.id}
                  write={repair}
                  dc={challans.find((d) => d.requestId === r.id)}
                />
              )}
            {!f.id ? (
              <Link className="secondary" href={path + "?id=" + r.id}>
                View details
              </Link>
            ) : (
              <>
                <p>
                  Original issue ·{" "}
                  {(c.original as Record<string, string>).issue || d.issue} ·{" "}
                  {(c.original as Record<string, string>).description ||
                    d.description}
                </p>
                <p>
                  Approved by {r.reviewer?.displayName} · {r.decisionNotes}
                </p>
                <p>RTP reason · {r.reason}</p>
                <p>Field findings · {r.visit.findings || "None recorded"}</p>
                {monitor && events.some((e) => e.kind === "handover") && (
                  <>
                    <VisitHistory
                      events={visits}
                      registered={c.unit?.serialCanonical ?? null}
                      reported={c.reportedSerial}
                    />
                    <RepairPanel
                      history={history}
                      staff={brc}
                      allowed={repair}
                      id={r.id}
                      version={c.version}
                      status={c.status}
                      reference={
                        events.find((e) => e.kind === "handover")!.reference!
                      }
                    />
                  </>
                )}
                {manage &&
                  options(c.status, !!gate, !!grn, verified).flatMap((kind) =>
                    (mode ? [mode] : ["pickup", "dropoff"]).map((m) => (
                      <MovementForm
                        key={kind + m + c.version}
                        kind={kind}
                        mode={m}
                        id={r.id}
                        version={c.version}
                        team={team}
                        brc={brc}
                        address={defaults?.address ?? address}
                        contact={defaults?.contact ?? (d.phone || d.email)}
                      />
                    )),
                  )}
                <h3 className="font-semibold">Return history</h3>
                {events.map((e) => (
                  <section
                    key={e.id}
                    className="grid gap-2 border-t pt-3 text-sm"
                  >
                    <strong>
                      {actions[e.kind as keyof typeof actions]} · {e.reference}
                    </strong>
                    <p>
                      Recorded by {e.actor.displayName} ·{" "}
                      {e.recordedAt.toISOString()}
                    </p>
                    {e.employee && <p>Employee · {e.employee.displayName}</p>}
                    {e.serial && (
                      <p className="whitespace-pre-wrap">Serial · {e.serial}</p>
                    )}
                    {Object.entries(e.details as Record<string, string>).map(
                      ([k, v]) =>
                        v &&
                        ![
                          "confirmed",
                          "employeeId",
                          "mode",
                          "serial",
                          "reference",
                        ].includes(k) && (
                          <p key={k}>
                            <span className="font-medium capitalize">{k}</span>{" "}
                            · {v}
                          </p>
                        ),
                    )}
                  </section>
                ))}
                <PreviousService cases={previous} />
              </>
            )}
          </Card>
        );
      })}
      {!f.id && (
        <div className="flex gap-3">
          {f.page > 1 && <Link href={link(f.page - 1)}>Previous</Link>}Page{" "}
          {f.page}
          {more && <Link href={link(f.page + 1)}>Next</Link>}
        </div>
      )}
    </Workspace>
  );
}
