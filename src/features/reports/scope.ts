import "server-only";
import { Prisma } from "@/generated/prisma/client";
import type { Transaction } from "../auth/server/repository";
import { directoryActor } from "../auth/server/service";
import { permits, requireAccess } from "../auth/server/policy";
import { thresholds, day } from "../sla/clock";
import { filters, bounds, type Filters } from "./schemas";
export const sql = Prisma.sql;
export type Query = Prisma.Sql;
export type Context = Awaited<ReturnType<typeof context>>;
export function inPeriod(period: ReturnType<typeof bounds>, value: Query) {
  return period.from
    ? sql`${value} >= ${period.from}::date AND ${value} < ${period.to}::date+1`
    : sql`true`;
}
export function ageSql(now: Date) {
  return sql`greatest(0,floor(extract(epoch from (${now}::timestamptz-c.registered_at))*1000/${day})::int)`;
}
export function bandSql() {
  return sql`CASE WHEN days>=${thresholds["Critical Red"].start} THEN 'Critical Red' WHEN days>=${thresholds.Red.start} THEN 'Red' WHEN days>=${thresholds.Yellow.start} THEN 'Yellow' ELSE 'Green' END`;
}
export async function context(tx: Transaction, token: string, input: unknown) {
  const { actor, scope } = await directoryActor(token, "complaints.read", tx);
  const f = filters.parse(input);
  const ids = scope.ids.filter((plantId) =>
    permits(actor, "reports.plant", { plantId }),
  );
  const global = scope.global && permits(actor, "reports.global");
  requireAccess(
    global || (ids.length && (!f.plantId || ids.includes(f.plantId))),
  );
  const [{ now }] = await tx.$queryRaw<
    { now: Date }[]
  >`SELECT CURRENT_TIMESTAMP(3) AS now`;
  const period = bounds(f, now);
  const access = f.plantId
    ? sql`c.plant_id=${f.plantId}::uuid`
    : global
      ? sql`true`
      : sql`c.plant_id IN (${Prisma.join(ids.map((id) => sql`${id}::uuid`))})`;
  return {
    actorId: actor.id,
    global,
    ids,
    now,
    f,
    period,
    base: base(f, access, now),
  };
}
function base(f: Filters, access: Query, now: Date) {
  const term = "%" + f.q.replace(/[\\%_]/g, "\\$&") + "%";
  const and = (condition: string, frag: Query) =>
    condition ? sql` AND ${frag}` : Prisma.empty;
  return sql`WITH scoped AS (
SELECT c.id,c.reference,c.plant_id,p.name plant,p.code plant_code,m.code model_code,c.source,c.status,c.previous_id,c.customer_name,c.dealer_code,c.identification,c.customer_id,c.unit_id,
c.registered_at AT TIME ZONE 'Asia/Kolkata' registered,
coalesce(nullif(trim(c.original->>'state'),''),'Unmapped') region,
coalesce(nullif(trim(c.original->>'zone'),''),'Unmapped') zone_name,
coalesce(m.name,c.reported_model) model,coalesce(u.serial_canonical,c.reported_serial) serial,
a.engineer_id,a.assigned_at, cl.recorded_at closed,cl.band frozen,
coalesce(cl.days,${ageSql(now)}) days
FROM complaint c JOIN plant p ON p.id=c.plant_id
LEFT JOIN product_model m ON m.id=c.model_id LEFT JOIN product_unit u ON u.id=c.unit_id
LEFT JOIN assignment a ON a.complaint_id=c.id AND a.ended_at IS NULL
LEFT JOIN closure_event cl ON cl.complaint_id=c.id AND cl.version=c.version AND NOT cl.reopened AND c.status='CLOSED'
WHERE ${access}
${and(f.status, sql`c.status=${f.status}`)} ${and(f.source, sql`c.source=${f.source}`)}
${and(f.q, sql`(c.reference ILIKE ${term} OR c.customer_name ILIKE ${term} OR c.reported_serial ILIKE ${term} OR u.serial_canonical ILIKE ${term} OR m.name ILIKE ${term} OR c.reported_model ILIKE ${term})`)}
), classified AS (SELECT *,coalesce(frozen,${bandSql()}) band FROM scoped),
cases AS (SELECT * FROM classified WHERE true
${and(f.state, sql`region=${f.state}`)} ${and(f.zone, sql`zone_name=${f.zone}`)} ${and(f.band, sql`band=${f.band}`)})`;
}
export const cohort = (ctx: Context) => inPeriod(ctx.period, sql`registered`);

// Mirrors complaints/identity.ts for counting. A later decision or the linked serial settles the gate check.
export const gateSettled = (
  gate: Query,
  complaint: Query,
) => sql`(${gate}.verification='Matched' OR (${gate}.verification NOT LIKE 'Pending review%' AND ${gate}.serial IS NOT NULL AND btrim(${gate}.serial,' ')=(SELECT u.serial_canonical FROM product_unit u JOIN complaint cu ON cu.unit_id=u.id WHERE cu.id=${complaint}))
OR EXISTS(SELECT FROM complaint_decision k WHERE k.complaint_id=${complaint} AND k.kind LIKE 'serial.%' AND k.version>${gate}.version))`;
export const activeEscalation = sql`EXISTS(SELECT FROM escalation_event e WHERE e.complaint_id=c.id AND e.kind IN ('raise','follow') AND NOT EXISTS(SELECT FROM escalation_event n WHERE n.previous_id=e.id))`;
