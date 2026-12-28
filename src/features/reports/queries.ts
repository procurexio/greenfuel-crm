import "server-only";
import { sql, inPeriod, type Context, type Query } from "./scope";
import { lifecycle } from "./lifecycle";
import {
  workload,
  monthly,
  distribution,
  visits,
  repairJoin,
  shipping,
} from "./analytics";
export function statement(ctx: Context): Query {
  const during = (date: Query) => inPeriod(ctx.period, date);
  const c = sql`c.reference "Complaint",c.plant "Plant"`;
  const closed = sql`e.recorded_at AT TIME ZONE 'Asia/Kolkata'`;
  const sent = sql`x.dispatched_at AT TIME ZONE 'Asia/Kolkata'`;
  const requested = sql`r.requested_at AT TIME ZONE 'Asia/Kolkata'`;
  const moved = sql`coalesce(t.occurred_at,t.recorded_at) AT TIME ZONE 'Asia/Kolkata'`;
  const assigned = sql`a.assigned_at AT TIME ZONE 'Asia/Kolkata'`;
  switch (ctx.f.report) {
    case "plants":
      return distribution(ctx, sql`plant||' · '||plant_code`);
    case "states":
      return distribution(ctx, sql`region`);
    case "zones":
      return distribution(ctx, sql`zone_name`);
    case "sla":
      return distribution(ctx, sql`band`);
    case "monthly":
    case "geography":
      return monthly(ctx, ctx.f.report === "geography");
    case "engineers":
      return workload(ctx);
    case "assignments":
      return sql`SELECT ${c},u.display_name "Engineer",${assigned} "Assigned",a.ended_at AT TIME ZONE 'Asia/Kolkata' "Ended",c.status "Status" FROM cases c JOIN assignment a ON a.complaint_id=c.id JOIN app_user u ON u.id=a.engineer_id WHERE ${during(assigned)} ORDER BY a.assigned_at DESC,a.id`;
    case "visits":
      return sql`SELECT ${c},u.display_name "Visit performer",v.actual_date "Visit",v.outcome "Outcome",v.verification "Serial check",v.follow_up "Follow up" ${visits} JOIN app_user u ON u.id=a.engineer_id WHERE ${during(sql`v.actual_date`)} ORDER BY v.actual_date DESC,v.id`;
    case "closed":
      return sql`SELECT ${c},c.registered "Registered",${closed} "Closed",e.stage "Path",initcap(e.outcome) "Outcome",e.days "Days",e.band "SLA",c.status "Status" FROM cases c JOIN closure_event e ON e.complaint_id=c.id WHERE NOT e.reopened AND ${during(closed)} ORDER BY e.recorded_at DESC,e.id`;
    case "rtp":
      return sql`SELECT ${c},${requested} "Requested",r.status "Decision",r.decided_at AT TIME ZONE 'Asia/Kolkata' "Decided" FROM cases c JOIN rtp_request r ON r.complaint_id=c.id WHERE ${during(requested)} ORDER BY r.requested_at DESC,r.id`;
    case "returns":
      return sql`SELECT ${c},t.kind "Activity",t.mode "Mode",${moved} "Event time",t.reference "Reference",t.verification "Serial check" FROM cases c JOIN rtp_request r ON r.complaint_id=c.id JOIN return_event t ON t.request_id=r.id WHERE ${during(moved)} ORDER BY 5 DESC,t.id`;
    case "repairs":
      return sql`SELECT ${c},c.model "Model",b.actual "Activity date",b.kind "Activity",u.display_name "Performed by",b.details->>'requiredParts' "Requested at diagnosis",b.details->>'part' "Part",b.quantity::text "Quantity",b.details->>'unit' "Unit",CASE WHEN b.kind='complete' THEN b.actual-(h.occurred_at AT TIME ZONE 'Asia/Kolkata')::date END "Days from handover" ${repairJoin} JOIN app_user u ON u.id=b.performer_id WHERE ${during(sql`b.actual`)} ORDER BY b.actual DESC,b.id`;
    case "parts":
      return sql`SELECT plant "Plant",plant_code "Plant code",model "Model",model_code "Model code",b.details->>'code' "Code",b.details->>'part' "Consumed part",b.details->>'unit' "Unit",sum(b.quantity)::text "Consumed",count(*)::int "Entries" ${repairJoin} WHERE b.kind='part' AND ${during(sql`b.actual`)} GROUP BY 1,2,3,4,5,6,7 ORDER BY 1,2,3,4,5,6,7`;
    case "qc":
      return sql`SELECT ${c},c.model "Model",b.actual "QC date",b.kind "Result",u.display_name "Inspector",done.actual "Completed" ${repairJoin} JOIN repair_event done ON done.id=b.completion_id AND done.job_id=b.job_id JOIN app_user u ON u.id=b.performer_id WHERE b.kind IN ('pass','fail') AND ${during(sql`b.actual`)} ORDER BY b.actual DESC,b.id`;
    case "dispatch":
    case "delivery":
      return sql`SELECT ${c},d.number "DC",p.courier "Courier",p.tracking "Tracking",${sent} "Dispatched",y.delivered "Delivered" ${shipping} LEFT JOIN delivery y ON y.dispatch_id=x.id WHERE ${ctx.f.report === "dispatch" ? during(sent) : sql`y.id IS NOT NULL AND ${during(sql`y.delivered`)}`} ORDER BY ${ctx.f.report === "dispatch" ? sent : sql`y.delivered`} DESC,x.id`;
    case "escalations":
      return sql`SELECT ${c},e.kind "Event",${closed} "Recorded",u.display_name "Recorded by" FROM cases c JOIN escalation_event e ON e.complaint_id=c.id JOIN app_user u ON u.id=e.actor_id WHERE ${during(closed)} ORDER BY e.recorded_at DESC,e.id`;
    default:
      return lifecycle(ctx);
  }
}
