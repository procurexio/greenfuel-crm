import type { ReactNode } from "react";
import { Logo } from "@/components/layout/logo";
import { dateLabel, stamp } from "@/lib/time";
import { labels } from "../field-visits/schemas";
import { names, type Action } from "../repairs/schemas";
import { PrintBar } from "./button";
import { papers } from "./schemas";
import type { PaperData } from "./service";
type Values = Record<string, ReactNode>;
type Texts = Record<string, string>;
function Table({ title, values }: { title: string; values: Values }) {
  const rows = Object.entries(values).filter(([, v]) => v);
  if (!rows.length) return null;
  return (
    <section className="break-inside-avoid">
      <h2 className="mb-1.5 text-sm font-semibold">{title}</h2>
      <table className="w-full border-collapse text-sm">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <th className="w-44 border p-2 text-left align-top font-medium">
                {k}
              </th>
              <td className="border p-2 align-top wrap-anywhere whitespace-pre-wrap">
                {v}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
function Log({
  title,
  heads,
  rows,
}: {
  title: string;
  heads: string[];
  rows: ReactNode[][];
}) {
  if (!rows.length) return null;
  return (
    <section>
      <h2 className="mb-1.5 text-sm font-semibold">{title}</h2>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            {heads.map((h) => (
              <th key={h} className="border bg-muted p-2 text-left font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, i) => (
            <tr key={i} className="break-inside-avoid">
              {cells.map((c, j) => (
                <td key={j} className="border p-2 align-top wrap-anywhere">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
function Signatures({ names }: { names: string[] }) {
  return (
    <section className="grid break-inside-avoid grid-cols-3 gap-8 pt-14">
      {names.map((n) => (
        <p key={n} className="border-t border-foreground pt-1.5 text-sm">
          {n}
          <span className="block text-xs text-muted-foreground">
            Name, signature, date
          </span>
        </p>
      ))}
    </section>
  );
}
const day = (d: Date | null | undefined) => d && dateLabel(d);
function product({ c }: PaperData) {
  return {
    Product: c.model
      ? c.model.name + " (" + c.model.code + ")"
      : c.reportedModel,
    "Serial number": c.unit?.serialCanonical ?? c.reportedSerial,
  };
}
function address(d: Texts) {
  return [d.address, d.city, d.state, d.postalCode].filter(Boolean).join(", ");
}
function Job(props: { data: PaperData }) {
  const { c, request, contact } = props.data;
  const d = c.details as Texts;
  const assignment = c.assignments.at(0);
  const visits = assignment?.visits ?? [];
  const report = visits.find((v) => v.kind === "report");
  const booked = visits.find((v) => v.kind !== "report");
  const work =
    request?.movements
      .flatMap((m) => m.repairs)
      .filter((e) => !["resume", "ready"].includes(e.kind)) ?? [];
  return (
    <>
      <Table
        title="Customer"
        values={{
          Name: c.customerName,
          Address:
            contact && address({ ...d, state: (c.original as Texts).state }),
          Phone: contact && d.phone,
        }}
      />
      <Table
        title="Product and problem"
        values={{
          ...product(props.data),
          "Purchase date": d.purchaseDate && dateLabel(d.purchaseDate),
          Problem: d.issue,
          Description: d.description !== d.issue && d.description,
        }}
      />
      <Table
        title="Engineer visit"
        values={{
          Engineer: assignment?.engineer.displayName,
          "Visit booked":
            booked &&
            dateLabel(booked.plannedDate) +
              (booked.plannedTime ? ", " + booked.plannedTime : ""),
          "Visited on": day(report?.actualDate),
          "Serial seen": report?.observedSerial,
          Condition: report?.condition,
          Findings: report?.findings,
          "Work done": report?.repair,
          Result: report?.outcome && labels[report.outcome],
        }}
      />
      <Log
        title="Repair Centre work"
        heads={["Date", "Step", "Details", "By"]}
        rows={work.map((e) => {
          const x = e.details as Texts;
          return [
            dateLabel(e.actual),
            names[e.kind as Action],
            [
              x.fault,
              x.cause && "Cause: " + x.cause,
              x.work,
              x.part &&
                x.part +
                  (e.quantity
                    ? ", quantity " + e.quantity + (x.unit ? " " + x.unit : "")
                    : ""),
              x.result,
              x.reason,
            ]
              .filter(Boolean)
              .join(". "),
            e.performer.displayName,
          ];
        })}
      />
      {!report && (
        <section className="break-inside-avoid">
          <h2 className="mb-1.5 text-sm font-semibold">
            Findings and work done
          </h2>
          <div className="h-40 border" />
        </section>
      )}
      <Signatures names={["Engineer", "Customer", "Plant"]} />
    </>
  );
}
function Receipt(props: { data: PaperData }) {
  const { c, request } = props.data;
  const moves = request!.movements;
  const grn = moves.findLast((m) => m.kind === "grn")!;
  const gate = moves.findLast((m) => m.kind === "gate");
  const pickup = moves.findLast((m) => m.kind === "pickup");
  const g = (gate?.details ?? {}) as Texts;
  const info = grn.details as Texts;
  return (
    <>
      <Table
        title="Receipt"
        values={{
          "GRN number": grn.reference,
          "GRN date": info.date && dateLabel(info.date),
          "Received on": gate?.occurredAt && stamp(gate.occurredAt),
          "Brought by": g.person,
          "Came by":
            grn.mode === "pickup" ? "GreenFuel pickup" : "Customer drop-off",
          "Collected on": pickup?.occurredAt && stamp(pickup.occurredAt),
          "Received by": gate?.actor.displayName,
          "Customer challan": g.challan,
        }}
      />
      <Table title="From" values={{ Customer: c.customerName }} />
      <Table
        title="Goods"
        values={{
          ...product(props.data),
          Quantity: "1",
          "Serial seen at the gate": gate?.serial,
          Condition: g.condition,
          Damage: g.damage,
          Accessories: g.accessories,
          Remarks: [g.remarks, info.remarks].filter(Boolean).join(". "),
        }}
      />
      <Signatures names={["Brought by", "Gate", "Store"]} />
    </>
  );
}
function Challan(props: { data: PaperData }) {
  const dc = props.data.request!.challan!;
  const to = dc.destination as Texts;
  const plan = dc.plan;
  return (
    <>
      <Table
        title="Challan"
        values={{
          "Challan number": dc.number,
          "Challan date": dateLabel(dc.issued),
          Reason: dc.reason,
        }}
      />
      <Table
        title="Send to"
        values={{ Name: to.recipient, Address: address(to), Phone: to.phone }}
      />
      <Log
        title="Goods"
        heads={["No.", "Product", "Serial number", "Quantity"]}
        rows={[["1", dc.model, dc.serial, "1"]]}
      />
      <Table
        title="Transport"
        values={{
          Courier: plan?.courier,
          "Tracking number": plan?.tracking,
          Packing: plan?.packaging,
          Accessories: plan?.accessories,
          "Sent on": plan?.dispatch && stamp(plan.dispatch.dispatchedAt),
          "Expected on": day(plan?.expected),
          Remarks: dc.remarks,
        }}
      />
      <p className="text-sm">
        Returned after service. Not for sale. This is not a tax invoice.
      </p>
      <Signatures names={["Prepared by", "Courier", "Received by"]} />
    </>
  );
}
// The sheet itself. The mobile app prints the same one.
export function PaperSheet({ data }: { data: PaperData }) {
  const { kind, c } = data;
  const Body = { job: Job, grn: Receipt, challan: Challan }[kind];
  const title = papers[kind];
  return (
    <article className="mx-auto grid min-h-[270mm] max-w-[210mm] content-start gap-5 border bg-white p-6 sm:p-[14mm] print:min-h-0 print:max-w-none print:border-0 print:p-0">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-foreground pb-4">
        <div>
          <Logo name="GreenFuel" />
          <p className="mt-1 text-sm">
            {c.plant.name} ({c.plant.code})
          </p>
        </div>
        <div className="sm:text-right">
          <h1 className="text-2xl font-semibold">{title}</h1>
          <p className="text-sm">{c.reference}</p>
          <p className="text-sm">Registered {stamp(c.registeredAt)}</p>
        </div>
      </header>
      <Body data={data} />
      <footer className="pt-4 text-xs text-muted-foreground">
        Printed from GreenFuel CRM by {data.by}, {stamp(data.now)}
      </footer>
    </article>
  );
}
export function PaperView({ data }: { data: PaperData }) {
  return (
    <main className="paper min-h-dvh bg-muted p-4 sm:p-8 print:min-h-0 print:bg-white print:p-0">
      <PrintBar title={papers[data.kind] + " " + data.c.reference} />
      <PaperSheet data={data} />
    </main>
  );
}
