import { ShippingActions, ShippingRecord } from "../dispatch/panel";
import { queues } from "../dispatch/schemas";
import { RepairActions, RepairHistory } from "../repairs/panel";
import { incomingStages } from "../repairs/schemas";
import { VisitHistory, PreviousService } from "../field-visits/history";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { cookieName } from "../auth/server/config";
import { viewer } from "../auth/server/viewer";
import { navigation } from "@/config/navigation";
import { Workspace } from "@/components/layout/workspace";
import { ActionPicker } from "@/components/ui/action-picker";
import { Empty, Facts, Fold, Panel, Timeline } from "@/components/ui/panel";
import { Pager, SearchBar } from "@/components/ui/list";
import { dateLabel, plantDay, plantMinute, stamp } from "@/lib/time";
import { CaseRoom } from "../cases/room";
import { Papers } from "../print/links";
import { CaseHeader } from "../journey/case-header";
import { NextPanel } from "../journey/progress";
import { Task } from "../journey/board";
import { names as decisions } from "../decisions/schemas";
import { returns } from "./repository";
import { options, choices, actions } from "./schemas";
import { MovementForm } from "./form";
type Data = Awaited<ReturnType<typeof returns>>;
const labels: Record<string, string> = {
  address: "Address",
  contact: "Contact",
  expected: "Expected date",
  person: "Handed over by",
  condition: "Condition",
  accessories: "Accessories",
  damage: "Damage",
  challan: "Challan",
  reason: "Reason",
  remarks: "Remarks",
};
const rank = ["pickup", "gate", "grn", "handover", "failed", "plan"];
function Movements({ row, data }: { row: Data["rows"][number]; data: Data }) {
  const c = row.complaint,
    d = c.details as Record<string, string>,
    events = row.movements;
  const plan = events.find((e) => e.kind === "plan"),
    mode = events[0]?.mode;
  const saved = plan?.details as Record<string, string> | undefined;
  const work = data.works.get(c.id)!;
  const kinds = options(
    c.status,
    events.some((e) => e.kind === "gate"),
    work.facts.grn,
    work.facts.verified,
  );
  const shared = {
    id: row.id,
    version: c.version,
    team: data.team,
    brc: data.brc,
    address: saved?.address ?? work.place,
    contact: saved?.contact ?? (d.phone || d.email),
    now: plantMinute(data.now),
    me: data.me,
    expected: c.unit?.serialCanonical ?? c.reportedSerial,
  };
  const texts: Record<string, [string, string]> = {
    pickup: ["I collected the product", "Next, receive it at the plant gate."],
    gate: ["The product arrived", "Check the serial number and condition."],
    failed: ["The pickup failed", "The pickup stays open for another try."],
    grn: ["Enter GRN", ""],
    handover: ["Hand over", ""],
  };
  const list =
    c.status === "RTP_APPROVED"
      ? [
          {
            key: "pickup",
            title: "We collect it",
            help: "The Plant Team picks it up from the customer.",
            content: <MovementForm {...shared} kind="plan" mode="pickup" />,
          },
          {
            key: "dropoff",
            title: "Customer brings it",
            help: "The customer drops it off at the plant.",
            content: <MovementForm {...shared} kind="plan" mode="dropoff" />,
          },
        ]
      : [...kinds]
          // The normal outcome first, then problems, then changes to the plan.
          .sort((a, b) => rank.indexOf(a) - rank.indexOf(b))
          .map((kind) => ({
            key: kind,
            title: kind === "plan" ? "Change the plan" : texts[kind][0],
            help:
              kind === "plan" ? "Save a new date or address." : texts[kind][1],
            content: (
              <MovementForm {...shared} kind={kind} mode={mode ?? "pickup"} />
            ),
          }));
  return (
    <ActionPicker
      label={
        c.status === "RTP_APPROVED"
          ? "How will the product come in?"
          : "What happened?"
      }
      options={list}
    />
  );
}
function Case({ data, incoming }: { data: Data; incoming: boolean }) {
  const r = data.rows[0];
  const c = r.complaint,
    d = c.details as Record<string, string>,
    original = c.original as Record<string, string>;
  const work = data.works.get(c.id)!;
  const { step } = work;
  const shipping = data.shippingIds.includes(r.id);
  const dc = data.challans.find((x) => x.requestId === r.id);
  const owner = incoming ? "BRC" : "Team";
  const mine = step?.owner === owner && (incoming ? data.repair : data.manage);
  const parts = r.movements.find((e) => e.kind === "handover");
  const now = plantMinute(data.now);
  return (
    <>
      <CaseHeader
        work={work}
        now={data.now.getTime()}
        approved
        back={{
          href: incoming ? "/incoming" : "/returns",
          title: incoming ? "Repair jobs" : "Returns",
        }}
        closed={c.closures[0]}
      />
      <NextPanel step={step} mine={mine}>
        {!mine ? null : incoming ? (
          ["READY_DISPATCH", "DISPATCHED"].includes(c.status) ? (
            shipping && <ShippingActions row={r} dc={dc} now={now} />
          ) : (
            <RepairActions
              history={data.history}
              staff={data.brc}
              id={r.id}
              version={c.version}
              status={c.status}
              today={now.slice(0, 10)}
              me={data.me}
            />
          )
        ) : (
          <Movements row={r} data={data} />
        )}
      </NextPanel>
      <Panel
        title="Customer and problem"
        aside={
          !incoming &&
          d.phone && (
            <a
              className="secondary"
              href={"tel:" + d.phone.replace(/[^\d+]/g, "")}
            >
              Call {d.phone}
            </a>
          )
        }
      >
        <Facts
          data={{
            Problem: original.issue || d.issue,
            "Engineer found": r.visit.findings,
            "Why plant repair": r.reason,
            "Approved by":
              r.reviewer &&
              r.reviewer.displayName +
                (r.decidedAt ? ", " + stamp(r.decidedAt) : ""),
            "Approval note": r.decisionNotes,
            Engineer: c.assignments[0]?.engineer.displayName,
            ...(!incoming && { Address: work.place, Email: d.email }),
          }}
        />
      </Panel>
      {data.room && <CaseRoom room={data.room} />}
      <Papers
        id={c.id}
        kinds={[
          "job",
          ...(work.facts.grn ? (["grn"] as const) : []),
          ...(dc ? (["challan"] as const) : []),
        ]}
      />
      {shipping && dc && (
        <Fold
          title="Shipment"
          note={dc.number}
          open={c.status === "DISPATCHED"}
        >
          <ShippingRecord row={r} dc={dc} />
        </Fold>
      )}
      {data.monitor && parts && (
        <Fold title="Repair history" note={data.history.length || "None yet"}>
          <RepairHistory history={data.history} />
        </Fold>
      )}
      <Fold title="Return history" note={r.movements.length || "None yet"}>
        <Timeline
          events={[
            ...r.movements.map((e) => {
              const details = e.details as Record<string, string>;
              return {
                key: e.id,
                at: e.recordedAt,
                when: stamp(e.recordedAt),
                by: e.actor.displayName,
                title:
                  e.kind === "plan"
                    ? e.mode === "pickup"
                      ? "Pickup planned"
                      : "Customer drop-off planned"
                    : actions[e.kind as keyof typeof actions],
                body: (
                  <div className="mt-2">
                    <Facts
                      data={{
                        Number: e.reference,
                        "Serial number": e.serial,
                        "Happened on": e.occurredAt && stamp(e.occurredAt),
                        Employee: e.employee?.displayName,
                        ...Object.fromEntries(
                          Object.entries(labels).map(([k, label]) => [
                            label,
                            k === "expected" && details[k]
                              ? dateLabel(details[k])
                              : details[k],
                          ]),
                        ),
                      }}
                    />
                  </div>
                ),
              };
            }),
            ...c.decisions.map((e) => ({
              key: e.id,
              at: e.recordedAt,
              when: stamp(e.recordedAt),
              by: e.actor.displayName,
              title: decisions[e.kind],
              body: <p className="mt-1">{e.reason}</p>,
            })),
          ]}
        />
      </Fold>
      {data.monitor && data.visits.length > 0 && (
        <Fold title="Engineer visits" note={data.visits.length}>
          <VisitHistory events={data.visits} />
        </Fold>
      )}
      {data.previous.length > 0 && (
        <Fold
          title="Earlier service on this product"
          note={data.previous.length}
        >
          <PreviousService cases={data.previous} />
        </Fold>
      )}
    </>
  );
}
export function OperationsView({
  data,
  incoming,
  acts,
}: {
  data: Data;
  incoming: boolean;
  // Oversight roles can follow every return but do not act on it here.
  acts: boolean;
}) {
  const { f, rows } = data;
  if (f.id && !rows.length) notFound();
  const path = incoming ? "/incoming" : "/returns";
  const owner = incoming ? "BRC" : "Team";
  return (
    <>
      {f.id ? (
        <Case data={data} incoming={incoming} />
      ) : (
        <>
          <SearchBar
            path={path}
            q={f.q}
            placeholder={
              data.showShipping
                ? "Customer, serial, challan or tracking number"
                : "Customer, reference or serial"
            }
          >
            <label className="sm:w-64">
              Stage
              <select name="stage" defaultValue={f.stage}>
                <option value="">All open stages</option>
                {Object.entries({
                  ...(incoming ? incomingStages : choices),
                  ...(data.showShipping ? queues : {}),
                }).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </SearchBar>
          {rows.length ? (
            <ul className="min-w-0 divide-y rounded-2xl border bg-card">
              {rows.map((r) => {
                const item = data.works.get(r.complaintId)!;
                return (
                  <Task
                    key={r.id}
                    item={{ ...item, requestId: r.id }}
                    owner={owner}
                    now={data.now.getTime()}
                    today={plantDay(data.now)}
                    mine={acts && item.step?.owner === owner}
                  />
                );
              })}
            </ul>
          ) : (
            <Empty title="Nothing in this list">
              {f.q || f.stage ? (
                <Link className="text-primary underline" href={path}>
                  Show everything
                </Link>
              ) : incoming ? (
                "Products appear here after the Plant Team hands them over."
              ) : (
                "Products appear here once plant repair is approved."
              )}
            </Empty>
          )}
          <Pager
            page={f.page}
            more={data.more}
            link={(page) =>
              path +
              "?" +
              new URLSearchParams({
                page: String(page),
                stage: f.stage,
                q: f.q,
              })
            }
          />
        </>
      )}
    </>
  );
}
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
  const data = await returns(
    (await cookies()).get(cookieName)!.value,
    input,
    incoming,
  );
  return (
    <Workspace page={title}>
      <OperationsView
        data={data}
        incoming={incoming}
        acts={user.grants.some(
          (g) => g.role === (incoming ? "BRC" : "PLANT_TEAM"),
        )}
      />
    </Workspace>
  );
}
