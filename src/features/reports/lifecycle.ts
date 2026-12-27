import "server-only";
import { sql, cohort, type Context } from "./scope";
export function lifecycle(ctx: Context) {
  const type = ctx.f.report;
  return sql`SELECT c.reference "Complaint",prior.reference "Previous",c.registered "Registered",c.source "Source",c.plant "Plant",c.zone_name "Zone",c.region "State",
c.customer_name "Customer",c.dealer_code "Dealer",c.model "Model",c.model_code "Model code",c.serial "Serial",u.display_name "Engineer",c.status "Status",c.days "Days",c.band "SLA",
v.total "Visit reports",v.last_visit "Last visit",r.status "RTP",CASE WHEN r.status='APPROVED' THEN r.decided_at AT TIME ZONE 'Asia/Kolkata' END "Approved",
t.collection "Collection",t.received "Gate receipt",t.grn "GRN",b.latest "Repair event",b.completed "Last completion",b.qc "Last QC",
d.number "DC",p.courier "Courier",p.tracking "Tracking",x.dispatched_at AT TIME ZONE 'Asia/Kolkata' "Dispatched",y.delivered "Delivered",
c.closed AT TIME ZONE 'Asia/Kolkata' "Closed",round((extract(epoch FROM ((c.closed AT TIME ZONE 'Asia/Kolkata')-c.registered))/3600)::numeric,2)::float8 "Resolution hours",
CASE WHEN e.kind IN ('raise','follow') THEN 'Open' WHEN e.kind IS NOT NULL THEN 'Ended' END "Escalation"
FROM cases c
LEFT JOIN complaint prior ON prior.id=c.previous_id AND prior.plant_id=c.plant_id
LEFT JOIN app_user u ON u.id=c.engineer_id
LEFT JOIN LATERAL (SELECT count(*)::int total,max(actual_date) last_visit FROM assignment a JOIN field_visit f ON f.assignment_id=a.id WHERE a.complaint_id=c.id AND f.kind='report') v ON true
LEFT JOIN LATERAL (SELECT id,status,decided_at FROM rtp_request WHERE complaint_id=c.id ORDER BY requested_at DESC,id LIMIT 1) r ON true
LEFT JOIN LATERAL (SELECT (array_agg(CASE WHEN kind='plan' THEN 'Planned '||mode ELSE kind END ORDER BY version DESC) FILTER(WHERE kind IN ('plan','pickup','failed')))[1] collection,max(occurred_at AT TIME ZONE 'Asia/Kolkata') FILTER(WHERE kind='gate') received,max(reference) FILTER(WHERE kind='grn') grn FROM return_event WHERE request_id=r.id) t ON true
LEFT JOIN LATERAL (SELECT (array_agg(b.kind ORDER BY b.version DESC))[1] latest,max(actual) FILTER(WHERE b.kind='complete') completed,(array_agg(b.kind ORDER BY b.version DESC) FILTER(WHERE b.kind IN ('pass','fail')))[1] qc FROM repair_event b JOIN return_event h ON h.id=b.job_id WHERE h.request_id=r.id) b ON true
LEFT JOIN challan d ON d.request_id=r.id LEFT JOIN dispatch_plan p ON p.challan_id=d.id LEFT JOIN dispatch x ON x.plan_id=p.id LEFT JOIN delivery y ON y.dispatch_id=x.id
LEFT JOIN LATERAL (SELECT kind FROM escalation_event WHERE complaint_id=c.id ORDER BY version DESC LIMIT 1) e ON true
WHERE ${cohort(ctx)} ${type === "repeat" ? sql`AND c.previous_id IS NOT NULL` : type === "pending" ? sql`AND c.status<>'CLOSED'` : type === "waiting" ? sql`AND c.status='WAITING_PARTS'` : sql``}
ORDER BY c.registered ${type === "pending" ? sql`ASC` : sql`DESC`},c.id`;
}
