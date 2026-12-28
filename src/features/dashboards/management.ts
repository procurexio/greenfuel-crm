import "server-only";
import type { Transaction } from "../auth/server/repository";
import {
  sql,
  cohort,
  activeEscalation,
  gateSettled,
  type Context,
} from "../reports/scope";
import { rows, plants } from "../reports/service";
import { monthly, distribution, workload } from "../reports/analytics";
import type { Row } from "../reports/schemas";
import { labels } from "../field-visits/schemas";
export async function management(tx: Transaction, ctx: Context) {
  const scoped = cohort(ctx);
  const all = async (query: ReturnType<typeof sql>, limit = 8) =>
    rows(tx, ctx, query, limit);
  const org = ctx.global
    ? (
        await tx.$queryRaw<
          Row[]
        >`SELECT (SELECT count(*)::int FROM plant) "Plants",(SELECT count(*)::int FROM app_user WHERE active) "Active employees",(SELECT count(*)::int FROM customer) "Customers",(SELECT count(*)::int FROM dealer WHERE active) "Active dealers",(SELECT count(*)::int FROM product_unit) "Products"`
      )[0]
    : null;
  const [summary] = await all(sql`SELECT count(*)::int "Registered",
count(*) FILTER(WHERE status<>'CLOSED')::int "Open",count(*) FILTER(WHERE status='CLOSED')::int "Closed",
count(*) FILTER(WHERE status<>'CLOSED' AND band='Red')::int "Overdue",
count(*) FILTER(WHERE status<>'CLOSED' AND band='Critical Red')::int "Critical delay",
count(*) FILTER(WHERE status<>'CLOSED' AND ${activeEscalation})::int "Active escalations",
count(*) FILTER(WHERE previous_id IS NOT NULL)::int "Repeats",
count(*) FILTER(WHERE status<>'CLOSED' AND engineer_id IS NULL)::int "Unassigned",
count(*) FILTER(WHERE status<>'CLOSED' AND engineer_id IS NOT NULL)::int "Assigned",
count(*) FILTER(WHERE status='RTP_PENDING')::int "Plant repair approvals",
count(*) FILTER(WHERE status='PICKUP_PENDING')::int "Awaiting collection",
count(*) FILTER(WHERE status IN ('HANDED_OVER','DIAGNOSIS'))::int "Awaiting repair",
count(*) FILTER(WHERE status='WAITING_PARTS')::int "Waiting for parts",
count(*) FILTER(WHERE status='QC_PENDING')::int "Pending QC",
count(*) FILTER(WHERE status='READY_DISPATCH')::int "Ready to dispatch",
count(*) FILTER(WHERE status='DISPATCHED')::int "Pending delivery",
count(*) FILTER(WHERE status IN ('DELIVERED','RESOLVED_SITE'))::int "Closure review",
coalesce((SELECT round(avg(r.score),1)::text||' of 5' FROM complaint_rating r JOIN cases c ON c.id=r.complaint_id WHERE ${scoped}),'None yet') "Customer rating"
FROM cases c WHERE ${scoped}`);
  const recent = (critical: boolean) =>
    all(
      sql`SELECT id::text id,reference "Complaint",status "Status",plant "Plant",days "Days",band "SLA" FROM cases WHERE ${scoped} ${critical ? sql`AND status<>'CLOSED' AND band='Critical Red' ORDER BY registered ASC` : sql`ORDER BY registered DESC`},id`,
      5,
    );
  const grouped = async (by: ReturnType<typeof sql>, pending = false) =>
    all(
      sql`SELECT ${by} "Group",count(*)::int "Total" FROM cases c WHERE ${scoped} ${pending ? sql`AND status<>'CLOSED'` : sql``} GROUP BY 1 ORDER BY 2 DESC,1`,
      35,
    );
  const status = await grouped(sql`status`);
  const stages = await grouped(
    sql`CASE WHEN status='NEW' THEN CASE WHEN customer_id IS NULL THEN 'Customer verification' WHEN unit_id IS NULL THEN 'Product verification' ELSE 'Awaiting assignment' END
WHEN status='RECEIVED' THEN (CASE WHEN EXISTS(SELECT FROM rtp_request r JOIN return_event e ON e.request_id=r.id WHERE r.complaint_id=c.id AND e.kind='gate' AND NOT coalesce(${gateSettled(sql`e`, sql`c.id`)},false)) THEN 'Serial verification' WHEN EXISTS(SELECT FROM rtp_request r JOIN return_event e ON e.request_id=r.id WHERE r.complaint_id=c.id AND e.kind='grn') THEN 'Pending handover' ELSE 'Pending GRN' END)
WHEN status IN ('RESOLVED_SITE','DELIVERED') THEN 'Closure review' ELSE status END`,
    true,
  );
  function named(rows: Row[]) {
    return rows.map((r) => ({
      ...r,
      Group: labels[String(r.Group)] ?? r.Group,
    }));
  }
  return {
    org,
    summary,
    f: ctx.f,
    period: ctx.period,
    plants: await plants(tx, ctx),
    trend: (await all(monthly(ctx), 12)).reverse(),
    status: named(status),
    stages: named(stages),
    sla: await grouped(sql`band`),
    sources: await grouped(sql`source`),
    states: await all(distribution(ctx, sql`region`)),
    zones: await all(distribution(ctx, sql`zone_name`)),
    distribution: await all(distribution(ctx, sql`plant||' · '||plant_code`)),
    engineers: await all(workload(ctx)),
    recent: await recent(false),
    critical: await recent(true),
  };
}
