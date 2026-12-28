import "server-only";
import { Prisma } from "@/generated/prisma/client";
import type { Transaction } from "../auth/server/repository";
import {
  sql,
  ageSql,
  bandSql,
  gateSettled,
  type Query,
} from "../reports/scope";
import type { Row } from "../reports/schemas";
import { labels } from "../field-visits/schemas";
export type Team = "FIELD_ENGINEER" | "PLANT_TEAM" | "BRC";
export async function operations(
  tx: Transaction,
  role: Team,
  ids: string[],
  actor: string,
) {
  const [{ now }] = await tx.$queryRaw<
    { now: Date }[]
  >`SELECT CURRENT_TIMESTAMP(3) AS now`;
  const engineer = role === "FIELD_ENGINEER",
    brc = role === "BRC";
  const base = sql`WITH jobs AS (
SELECT c.id,c.reference,c.status,c.registered_at,${ageSql(now)} days,
${engineer ? sql`a.id assignment_id,a.assigned_at,v.planned_date,v.planned_time` : sql`r.id request_id,coalesce(${gateSettled(sql`gate`, sql`c.id`)},false) settled,grn.id grn,h.id job_id,d.id dc,p.id plan`}
FROM complaint c
${
  engineer
    ? sql`JOIN assignment a ON a.complaint_id=c.id AND a.ended_at IS NULL AND a.engineer_id=${actor}::uuid
LEFT JOIN LATERAL (SELECT planned_date,planned_time FROM assignment aa JOIN field_visit v ON v.assignment_id=aa.id WHERE aa.complaint_id=c.id ORDER BY v.version DESC LIMIT 1) v ON true`
    : sql`JOIN rtp_request r ON r.complaint_id=c.id AND r.status='APPROVED'
LEFT JOIN return_event gate ON gate.request_id=r.id AND gate.kind='gate'
LEFT JOIN return_event grn ON grn.request_id=r.id AND grn.kind='grn'
LEFT JOIN return_event h ON h.request_id=r.id AND h.kind='handover'
LEFT JOIN challan d ON d.request_id=r.id LEFT JOIN dispatch_plan p ON p.challan_id=d.id`
}
WHERE c.plant_id IN (${Prisma.join(ids.map((id) => sql`${id}::uuid`))}) AND c.status<>'CLOSED'
${brc ? sql`AND h.id IS NOT NULL` : sql``}), active AS (SELECT *,${bandSql()} band FROM jobs)`;
  const query = (body: Query) => tx.$queryRaw<Row[]>(sql`${base} ${body}`);
  const priority = sql`count(*) FILTER(WHERE band='Red')::int "Overdue",count(*) FILTER(WHERE band='Critical Red')::int "Critical delay"`;
  const due = sql`status='VISIT_SCHEDULED' AND planned_date<=(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date`;
  const [summary] = await query(
    engineer
      ? sql`SELECT count(*)::int "Assigned",count(*) FILTER(WHERE status='ASSIGNED')::int "New assignments",count(*) FILTER(WHERE status='VISIT_SCHEDULED' AND NOT (${due}))::int "Upcoming visits",count(*) FILTER(WHERE ${due})::int "Visits today or earlier · Unreported",count(*) FILTER(WHERE status='CUSTOMER_UNAVAILABLE')::int "Customer unavailable",count(*) FILTER(WHERE status='FOLLOW_UP')::int "Further visits",count(*) FILTER(WHERE status='RTP_PENDING')::int "Awaiting plant repair approval",${priority} FROM active`
      : brc
        ? sql`SELECT count(*) FILTER(WHERE status='HANDED_OVER')::int "Incoming",count(*) FILTER(WHERE status='DIAGNOSIS')::int "Diagnosis",count(*) FILTER(WHERE status='REPAIR')::int "Active repairs",count(*) FILTER(WHERE status='WAITING_PARTS')::int "Waiting for parts",count(*) FILTER(WHERE status='QC_PENDING')::int "Repair completed · QC pending",count(*) FILTER(WHERE status='REWORK')::int "QC failed · Rework",count(*) FILTER(WHERE status='QC_PASSED')::int "QC passed",count(*) FILTER(WHERE status='READY_DISPATCH')::int "Ready to dispatch",count(*) FILTER(WHERE status='READY_DISPATCH' AND dc IS NULL)::int "Pending challan",count(*) FILTER(WHERE status='READY_DISPATCH' AND dc IS NOT NULL)::int "Pending dispatch",count(*) FILTER(WHERE status='DISPATCHED')::int "Pending delivery",${priority} FROM active`
        : sql`SELECT count(*) FILTER(WHERE status='RTP_APPROVED')::int "Approved · Awaiting plan",
count(*) FILTER(WHERE status='PICKUP_PENDING')::int "Pending pickups",
count(*) FILTER(WHERE status='PICKUP_PENDING' AND EXISTS(SELECT FROM return_event t WHERE t.request_id=active.request_id AND t.kind='plan' AND t.mode='pickup' AND nullif(t.details->>'expected','') IS NOT NULL AND NOT EXISTS(SELECT FROM return_event f WHERE f.request_id=t.request_id AND f.version>t.version AND f.kind IN ('failed','plan'))))::int "Scheduled pickups",
(SELECT count(*)::int FROM active a JOIN return_event t ON t.request_id=a.request_id WHERE t.kind='failed') "Failed attempts",
count(*) FILTER(WHERE status='DROP_OFF_PENDING')::int "Expected drop-offs",
count(*) FILTER(WHERE status='PICKED_UP')::int "Collected in transit",
count(*) FILTER(WHERE status IN ('PICKED_UP','DROP_OFF_PENDING'))::int "Pending gate receipt",
count(*) FILTER(WHERE status='RECEIVED' AND NOT settled)::int "Serial review",
count(*) FILTER(WHERE status='RECEIVED' AND grn IS NULL)::int "Pending GRN",
count(*) FILTER(WHERE status='RECEIVED' AND grn IS NOT NULL AND settled)::int "Pending handover" FROM active`,
  );
  const stages = brc
    ? (
        await query(
          sql`SELECT status,count(*)::int "Total" FROM active GROUP BY status ORDER BY 2 DESC,status`,
        )
      ).map((r) => ({ Group: labels[String(r.status)], Total: r.Total }))
    : [];
  const recent = await query(
    engineer
      ? sql`SELECT reference "Complaint",v.kind "Activity",v.recorded_at AT TIME ZONE 'Asia/Kolkata' "Recorded" FROM active a JOIN field_visit v ON v.assignment_id=a.assignment_id ORDER BY v.recorded_at DESC LIMIT 6`
      : brc
        ? sql`SELECT reference "Complaint",b.kind "Activity",b.actual "Date" FROM active a JOIN repair_event b ON b.job_id=a.job_id ORDER BY b.recorded_at DESC LIMIT 6`
        : sql`SELECT a.reference "Complaint",t.kind "Activity",t.recorded_at AT TIME ZONE 'Asia/Kolkata' "Recorded" FROM active a JOIN return_event t ON t.request_id=a.request_id WHERE t.kind IN ('plan','pickup','gate','failed','grn','handover') ORDER BY t.recorded_at DESC LIMIT 6`,
  );
  const list = await query(
    sql`SELECT ${engineer ? sql`id` : sql`request_id`}::text id,reference "Complaint",status "Status",days "Days",band "SLA" FROM active ${!engineer && !brc ? sql`WHERE job_id IS NULL` : sql``} ORDER BY registered_at,id LIMIT 8`,
  );
  const schedule = engineer
    ? await query(
        sql`SELECT id::text id,reference "Complaint",planned_date "Visit",planned_time "Time" FROM active WHERE status='VISIT_SCHEDULED' ORDER BY planned_date,planned_time,id LIMIT 8`,
      )
    : [];
  return { role, summary, stages, recent, list, schedule };
}
