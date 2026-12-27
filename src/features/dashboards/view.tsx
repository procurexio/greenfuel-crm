import Link from "next/link";
import { Controls, Table } from "../reports/components";
import { url, type Report, type Row } from "../reports/schemas";
import { thresholds, type Band } from "../sla/clock";
import { Chart } from "./chart";
import type { dashboard } from "./service";
type Data = Awaited<ReturnType<typeof dashboard>>;
const card = "min-w-0 rounded-2xl border bg-white p-4 sm:p-5 space-y-3";
function Metrics({
  values,
  links = {},
}: {
  values: Row;
  links?: Record<string, string>;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
      {Object.entries(values).map(([label, n]) => {
        const style =
          "flex flex-col justify-between gap-2 rounded-xl border p-4 " +
          (label === "Critical delay"
            ? "border-red-900 bg-red-900 text-white"
            : label === "Overdue"
              ? "bg-red-50 text-red-900"
              : "bg-white text-brand");
        const body = (
          <>
            <span className="text-sm font-medium">{label}</span>
            <strong className="text-2xl tabular-nums">{String(n)}</strong>
          </>
        );
        return links[label] && Number(n) > 0 ? (
          <Link
            key={label}
            href={links[label]}
            className={
              style + " hover:border-primary hover:shadow-sm hover:underline"
            }
          >
            {body}
          </Link>
        ) : (
          <div key={label} className={style}>
            {body}
          </div>
        );
      })}
    </div>
  );
}
function Figure({
  title,
  data,
  trend = false,
  href,
}: {
  title: string;
  data: Row[];
  trend?: boolean;
  href?: string;
}) {
  return (
    <section className={card}>
      <h3 className="font-semibold">{title}</h3>
      {data.length ? (
        <>
          <Chart data={data} trend={trend} />
          <details>
            <summary className="cursor-pointer text-sm text-primary">
              View figures
            </summary>
            <Table title={title} data={data} />
          </details>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          No activity in this selection.
        </p>
      )}
      {href && (
        <Link
          href={href}
          className="inline-block text-sm font-semibold text-primary underline"
        >
          Full report
        </Link>
      )}
    </section>
  );
}
function List({
  title,
  data,
  path,
}: {
  title: string;
  data: Row[];
  path?: string;
}) {
  return (
    <section className={card}>
      <h3 className="font-semibold">{title}</h3>
      <Table data={data} path={path} title={title} />
    </section>
  );
}
function Management({ data: d }: { data: NonNullable<Data["admin"]> }) {
  const f = d.f;
  const report = (report: Report) => url(f, { report });
  const pending = (more: Record<string, string> = {}) =>
    "/complaints/pending?" +
    new URLSearchParams({
      q: f.q,
      state: f.state,
      zone: f.zone,
      plantId: f.plantId,
      status: f.status,
      source: f.source,
      band: f.band,
      ...more,
    });
  const byStatus = (status: string) => pending({ status });
  const links = {
    Registered: report("lifecycle"),
    Open: pending(),
    Closed: url(f, { report: "lifecycle", status: "CLOSED" }),
    Repeats: report("repeat"),
    Overdue: pending({ band: "Red" }),
    "Critical delay": pending({ band: "Critical Red" }),
    "Active escalations": pending({ escalated: "open" }),
    "RTP approvals": byStatus("RTP_PENDING"),
    "Awaiting collection": byStatus("PICKUP_PENDING"),
    "Waiting for parts": byStatus("WAITING_PARTS"),
    "Pending QC": byStatus("QC_PENDING"),
    "Ready to dispatch": byStatus("READY_DISPATCH"),
    "Pending delivery": byStatus("DISPATCHED"),
    "Closure review": "/complaints?status=PENDING_CLOSURE",
  };
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold tracking-tight">
          {d.org ? "Global overview" : "Plant overview"}
        </h2>
        <Link href={report("lifecycle")} className="primary">
          Open reports
        </Link>
      </div>
      {d.org && (
        <section className="space-y-3">
          <h3 className="text-sm font-medium">Organization · Current totals</h3>
          <Metrics values={d.org} />
        </section>
      )}
      <details
        className={card}
        open={
          Object.entries(f).some(
            ([key, v]) =>
              Boolean(v) && !["report", "page", "period"].includes(key),
          ) || f.period !== "all"
        }
      >
        <summary className="cursor-pointer font-semibold text-primary">
          Filter complaints ·{" "}
          {d.period.from ? d.period.from + " – " + d.period.to : "All dates"}
        </summary>
        <Controls f={f} plants={d.plants} home />
      </details>
      <div className="space-y-3">
        <h3 className="font-semibold">
          Registered in period · Current position
        </h3>
        <p className="text-sm text-muted-foreground">
          Operational links open live queues across all dates. Times use
          Asia/Kolkata.
        </p>
        <Metrics values={d.summary} links={links} />
      </div>
      <List
        title="Critical complaints · Oldest five"
        data={d.critical}
        path="/complaints"
      />
      <Figure
        data={d.trend}
        title="Monthly activity · Latest 12 active months by event date"
        trend
        href={report("monthly")}
      />
      <div className="grid min-w-0 gap-5 xl:grid-cols-2">
        <Figure
          title="Open and closed"
          data={["Open", "Closed"].map((Group) => ({
            Group,
            Total: d.summary[Group],
          }))}
        />
        <Figure
          title="SLA classification"
          data={d.sla.map((r) => ({
            ...r,
            Group: thresholds[r.Group as Band].label,
          }))}
          href={report("sla")}
        />
        <Figure title="Complaint status" data={d.status} />
        <Figure title="Source" data={d.sources} />
        <Figure
          title="Pending stages"
          data={d.stages}
          href={report("pending")}
        />
        <Figure
          title="Plants · Top eight by volume"
          data={d.distribution}
          href={report("plants")}
        />
        <Figure
          title="States · Top eight by volume"
          data={d.states}
          href={report("states")}
        />
        <Figure
          title="Zones · Top eight by volume"
          data={d.zones}
          href={report("zones")}
        />
      </div>
      <List
        title="Engineer workload · First eight by name"
        data={d.engineers}
      />
      <Link className="text-primary underline" href={report("engineers")}>
        All engineer workloads
      </Link>
      <List title="Recent registrations" data={d.recent} path="/complaints" />
    </>
  );
}
const queues = {
  FIELD_ENGINEER: {
    path: "/my-complaints",
    title: "My complaints",
    filters: {
      "New assignments": "ASSIGNED",
      "Upcoming visits": "VISIT_SCHEDULED",
      "Customer unavailable": "CUSTOMER_UNAVAILABLE",
      "Further visits": "FOLLOW_UP",
      "Pending RTP": "RTP_PENDING",
    },
  },
  PLANT_TEAM: {
    path: "/returns",
    title: "Plant operations",
    filters: {
      "Approved · Awaiting plan": "RTP_APPROVED",
      "Pending pickups": "PICKUP_PENDING",
      "Failed attempts": "failed",
      "Expected drop-offs": "DROP_OFF_PENDING",
      "Collected in transit": "PICKED_UP",
      "Serial review": "review",
      "Pending GRN": "grn",
      "Pending handover": "handover",
    },
  },
  BRC: {
    path: "/incoming",
    title: "Repair centre",
    filters: {
      Incoming: "HANDED_OVER",
      Diagnosis: "DIAGNOSIS",
      "Active repairs": "REPAIR",
      "Waiting for parts": "WAITING_PARTS",
      "Repair completed · QC pending": "QC_PENDING",
      "QC failed · Rework": "REWORK",
      "QC passed": "QC_PASSED",
      "Ready to dispatch": "READY_DISPATCH",
      "Pending DC": "pendingDC",
      "Pending dispatch": "READY_DISPATCH",
      "Pending delivery": "DISPATCHED",
    },
  },
};
export function Dashboard({ admin, panels }: Data) {
  return (
    <>
      {admin && <Management data={admin} />}
      {panels.map((p) => {
        const { path, title, filters } = queues[p.role];
        const personal = p.role === "FIELD_ENGINEER";
        const links = Object.fromEntries(
          Object.entries(filters).map(([k, v]) => [
            k,
            path + (personal ? "?status=" : "?stage=") + v,
          ]),
        );
        return (
          <section key={p.role} className="min-w-0 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand p-6 text-white">
              <div>
                <p className="text-sm text-[#bef08d]">
                  Open work · Asia/Kolkata
                </p>
                <h2 className="text-2xl font-semibold">{title}</h2>
              </div>
              <Link
                href={path}
                className="rounded-lg bg-white px-4 py-3 font-semibold text-brand"
              >
                Open queue →
              </Link>
            </div>
            <Metrics values={p.summary} links={links} />
            {personal && (
              <List
                title="Visit schedule · Earliest eight"
                data={p.schedule}
                path={path}
              />
            )}
            <List
              title="Priority complaints · Oldest eight"
              data={p.list}
              path={path}
            />
            {p.role === "BRC" && (
              <Figure title="Repair stages" data={p.stages} />
            )}
            <List title="Recent activity on open work" data={p.recent} />
          </section>
        );
      })}
    </>
  );
}
