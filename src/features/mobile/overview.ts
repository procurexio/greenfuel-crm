import "server-only";
import { stamp, dateLabel } from "@/lib/time";
import { calendar } from "../calendar/service";
import { alerts } from "../alerts/service";
import { searchCases } from "../cases/service";
import { dashboard } from "../dashboards/service";
import { labels } from "../field-visits/schemas";
import { work } from "../journey/repository";
import { report } from "../reports/service";
import {
  dateColumns,
  exportLimit,
  pageSize,
  periods,
  reports,
  type Report as ReportName,
  type Row,
} from "../reports/schemas";
import { sources } from "../complaints/schemas";
import { bands, thresholds, type Band } from "../sla/clock";
import { activity } from "../activity/service";
import { areas, describe } from "../activity/schemas";
import { Missing } from "@/lib/server/api";
import { welcomeFor } from "../onboarding/service";
import type {
  Alerts,
  CalendarWeek,
  Hit,
  Home,
  Listing,
  Overview,
  Report,
  ReportFilters,
  TimelineEvent,
} from "./contract";
import { entries, item, list, target } from "./base";
import { deskCounts } from "./engineer";
import type { Identity } from "../auth/identity";
type Query = Record<string, string>;
export async function home(
  token: string,
  user: Identity,
  batch?: string,
): Promise<Home> {
  const data = await work(token, batch);
  const bell = await alerts(token);
  const field = user.grants.some((g) =>
    ["FIELD_ENGINEER", "PLANT_TEAM", "BRC"].includes(g.role),
  );
  return {
    name: data.name,
    today: data.today,
    batch: data.batch,
    desks: data.desks.map((d) => ({
      owner: d.owner,
      more: d.more,
      mine: d.mine.map((i) => item(i, data.now, d.owner)),
      waiting: d.waiting.map((i) => item(i, data.now, d.owner)),
    })),
    catalog: (data.catalog ?? []).map((c) => ({
      id: c.id,
      reference: c.reference,
      model: c.reportedModel,
      note: c.catalogRequest,
      plant: c.plant.name,
      registeredAt: c.registeredAt.toISOString(),
    })),
    counts: field ? await deskCounts(token) : [],
    unread: bell.unread,
    welcome: await welcomeFor(user),
  };
}
export async function bell(token: string, page?: string): Promise<Alerts> {
  const data = await alerts(token, page);
  return {
    ...data,
    items: data.items.map(({ href, ...i }) => ({ ...i, target: target(href) })),
  };
}
export async function search(
  token: string,
  query: Query,
): Promise<Listing<Hit>> {
  const { hits, page, more } = await searchCases(token, query.q, query.page);
  return {
    page,
    more,
    items: hits.map(({ href, ...h }) => ({ ...h, target: target(href) })),
  };
}
export async function week(token: string, query: Query): Promise<CalendarWeek> {
  const d = await calendar(token, query);
  return {
    today: d.today,
    days: d.days,
    previous: d.previous,
    next: d.next,
    plants: d.plants.map((p) => ({ value: p.id, label: p.name })),
    plantId: d.plantId ?? null,
    engineers: d.engineers.map((e) => ({ id: e.id, name: e.displayName })),
    page: d.page,
    more: d.more,
    entries: d.entries.map(({ href, ...e }) => ({
      ...e,
      target: target(href),
    })),
  };
}
const tone: Record<string, "bad" | "warn"> = {
  Overdue: "bad",
  "Critical delay": "bad",
  "Active escalations": "bad",
  Unassigned: "warn",
  "Plant repair approvals": "warn",
  "Closure review": "warn",
};
const totals = (rows: Row[]) =>
  rows.map((r) => ({
    label: String(r.Group ?? "Unmapped"),
    value: Number(r.Total ?? 0),
  }));
export async function overview(token: string, query: Query): Promise<Overview> {
  const { period, from, to, plantId } = query;
  const { admin: d } = await dashboard(token, { period, from, to, plantId });
  if (!d) throw new Missing();
  const tiles = (row: Row) =>
    Object.entries(row).map(([label, value]) => ({
      label,
      value: String(value ?? 0),
      ...(tone[label] && Number(value) > 0 && { tone: tone[label] }),
    }));
  // The analytics queries name their first column after what they group by.
  const grouped = (rows: Row[]) =>
    rows.map((r) => {
      const [label, value] = Object.values(r);
      return { label: String(label ?? "Unmapped"), value: Number(value ?? 0) };
    });
  const chart = (
    key: string,
    title: string,
    rows: { label: string; value: number }[],
  ) => (rows.length ? [{ key, title, rows }] : []);
  return {
    plants: d.plants.map((p) => ({ value: p.id, label: p.name })),
    periods: entries(periods).filter((p) => p.value !== "custom"),
    tiles: tiles(d.summary),
    organization: d.org ? tiles(d.org) : [],
    charts: [
      ...chart("stages", "Where open cases are", totals(d.stages)),
      ...chart(
        "sla",
        "Time taken",
        d.sla.map((r) => ({
          label: thresholds[r.Group as Band]?.label ?? String(r.Group),
          value: Number(r.Total),
        })),
      ),
      ...chart("sources", "How complaints arrive", totals(d.sources)),
      ...chart("plants", "By plant", grouped(d.distribution)),
      ...chart("states", "By state", grouped(d.states)),
      ...chart("zones", "By zone", grouped(d.zones)),
      ...chart("engineers", "Engineer workload", grouped(d.engineers)),
    ],
    trend: d.trend.map((r) => {
      const [label] = Object.values(r);
      return {
        label: String(label),
        registered: Number(r.Registered ?? 0),
        closed: Number(r.Closures ?? 0),
      };
    }),
    critical: d.critical.map((r) => ({
      id: String(r.id),
      reference: String(r.Complaint),
      status: labels[String(r.Status)] ?? String(r.Status),
      plant: String(r.Plant),
      age: {
        days: Number(r.Days),
        band: r.SLA as Band,
        label: thresholds[r.SLA as Band].label,
      },
    })),
  };
}
export function reportFilters(
  plants: { value: string; label: string }[],
): ReportFilters {
  return {
    reports: entries(reports),
    periods: entries(periods),
    plants,
    statuses: entries(labels),
    bands: bands.map((value) => ({ value, label: thresholds[value].label })),
    sources: list(sources),
    exportLimit,
  };
}
function cell(column: string, value: Row[string]) {
  if (value === null || value === undefined) return "";
  if (value instanceof Date)
    // The query already moved each moment to India time, so only the label is made here.
    return dateColumns.has(column)
      ? dateLabel(value)
      : stamp(new Date(value.getTime() - 330 * 60_000));
  return String(value);
}
export async function reportPage(
  token: string,
  query: Query,
): Promise<{ report: Report; filters: ReportFilters }> {
  const d = await report(token, query);
  const columns = d.rows.length ? Object.keys(d.rows[0]) : [];
  const hidden = new Set(["id"]);
  const shown = columns.filter((c) => !hidden.has(c));
  return {
    filters: reportFilters(
      d.plants.map((p) => ({ value: p.id, label: p.name })),
    ),
    report: {
      title: reports[d.f.report as ReportName],
      columns: shown,
      rows: d.rows.map((r) => shown.map((c) => cell(c, r[c]))),
      total: d.total,
      page: d.f.page,
      more: d.f.page * pageSize < d.total,
      summary: Object.entries(d.summary).map(([label, value]) => ({
        label,
        value: String(value ?? 0),
      })),
    },
  };
}
export async function activityLog(
  token: string,
  query: Query,
): Promise<Listing<TimelineEvent>> {
  const d = await activity(token, query);
  return {
    page: d.f.page,
    more: d.more,
    stages: entries(areas),
    items: d.rows.map((r) => ({
      key: r.id,
      at: r.occurredAt.toISOString(),
      by: r.actor?.displayName ?? "System",
      title: describe(r.action),
      text: [
        r.complaint &&
          r.complaint.reference +
            (r.complaint.customerName ? ", " + r.complaint.customerName : ""),
        r.subject?.displayName,
        r.customer?.name,
        r.dealer?.name,
        r.productModel?.name,
        r.unit?.serialCanonical,
        r.zone?.name,
        r.state?.name,
        r.plant?.name,
      ]
        .filter(Boolean)
        .join(", "),
    })),
  };
}
