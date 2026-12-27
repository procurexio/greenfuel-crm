import "server-only";
import { sql, cohort, inPeriod, type Context, type Query } from "./scope";
export const repairJoin = sql`FROM cases c JOIN rtp_request r ON r.complaint_id=c.id JOIN return_event h ON h.request_id=r.id AND h.kind='handover' JOIN repair_event b ON b.job_id=h.id`;
export const shipping = sql`FROM cases c JOIN rtp_request r ON r.complaint_id=c.id JOIN challan d ON d.request_id=r.id JOIN dispatch_plan p ON p.challan_id=d.id JOIN dispatch x ON x.plan_id=p.id`;
export const visits = sql`FROM cases c JOIN assignment a ON a.complaint_id=c.id JOIN field_visit v ON v.assignment_id=a.id AND v.kind='report'`;
export function monthly(ctx: Context, geo = false) {
  const by = geo ? sql`,region "State",zone_name "Zone"` : sql``;
  const site = sql`v.actual_date`;
  const close = sql`e.recorded_at AT TIME ZONE 'Asia/Kolkata'`;
  const during = (date: Query) => inPeriod(ctx.period, date);
  return sql`SELECT to_char(dt,'YYYY-MM') "Month" ${by},
count(*) FILTER(WHERE event='register')::int "Registered",count(*) FILTER(WHERE event='close')::int "Closures",
count(distinct id) FILTER(WHERE event='close')::int "Distinct closed",
count(*) FILTER(WHERE repeat_case)::int "Repeats",
count(distinct id) FILTER(WHERE event='site')::int "Site resolved",
count(distinct id) FILTER(WHERE event='repair')::int "Plant repaired",
count(*) FILTER(WHERE event='delivery')::int "Delivered"
FROM (
 SELECT registered dt,id,region,zone_name,'register' event,previous_id IS NOT NULL repeat_case FROM cases WHERE ${cohort(ctx)}
 UNION ALL SELECT ${close},c.id,region,zone_name,'close',false FROM cases c JOIN closure_event e ON e.complaint_id=c.id WHERE NOT e.reopened AND ${during(close)}
 UNION ALL SELECT ${site},c.id,region,zone_name,'site',false ${visits} WHERE v.outcome='RESOLVED_SITE' AND ${during(site)}
 UNION ALL SELECT b.actual,c.id,region,zone_name,'repair',false ${repairJoin} WHERE b.kind='complete' AND ${during(sql`b.actual`)}
 UNION ALL SELECT y.delivered,c.id,region,zone_name,'delivery',false ${shipping} JOIN delivery y ON y.dispatch_id=x.id WHERE ${during(sql`y.delivered`)}
) events GROUP BY 1 ${geo ? sql`,2,3` : sql``} ORDER BY 1 DESC ${geo ? sql`,2,3` : sql``}`;
}
export function distribution(ctx: Context, group: Query) {
  return sql`SELECT ${group} "Group",count(*)::int "Total",count(*) FILTER(WHERE status<>'CLOSED')::int "Open",count(*) FILTER(WHERE status='CLOSED')::int "Closed",
count(*) FILTER(WHERE previous_id IS NOT NULL)::int "Repeats",
count(*) FILTER(WHERE band='Green')::int "Within SLA",
count(*) FILTER(WHERE band='Yellow')::int "Approaching",
count(*) FILTER(WHERE band='Red')::int "Overdue",
count(*) FILTER(WHERE band='Critical Red')::int "Critical"
FROM cases WHERE ${cohort(ctx)} GROUP BY 1 ORDER BY 2 DESC,1`;
}
export function workload(ctx: Context) {
  return sql`SELECT u.display_name "Engineer",
count(*) FILTER(WHERE current_job)::int "Assigned",
count(*) FILTER(WHERE current_job AND status<>'CLOSED')::int "Unresolved",
count(*) FILTER(WHERE current_job AND status<>'CLOSED' AND band='Red')::int "Overdue",
count(*) FILTER(WHERE current_job AND status<>'CLOSED' AND band='Critical Red')::int "Critical",
count(*) FILTER(WHERE historical)::int "Ended assignments",count(distinct work.id) FILTER(WHERE transferred)::int "Reassigned away",
count(*) FILTER(WHERE outcome IS NOT NULL)::int "Reports",
count(*) FILTER(WHERE outcome IS NOT NULL AND outcome<>'CUSTOMER_UNAVAILABLE')::int "Completed visits",
count(*) FILTER(WHERE outcome='CUSTOMER_UNAVAILABLE')::int "Unavailable",
count(distinct work.id) FILTER(WHERE outcome='RESOLVED_SITE')::int "Site resolved",
count(*) FILTER(WHERE outcome='RTP_RECOMMENDED')::int "RTP recommended"
FROM (
 SELECT a.engineer_id,c.id,c.status,c.band,a.ended_at IS NULL current_job,a.ended_at IS NOT NULL historical,EXISTS(SELECT FROM assignment n WHERE n.complaint_id=c.id AND n.assigned_at>=a.ended_at AND n.id<>a.id AND n.engineer_id<>a.engineer_id) transferred,NULL::text outcome
 FROM cases c JOIN assignment a ON a.complaint_id=c.id WHERE ${cohort(ctx)}
 UNION ALL SELECT a.engineer_id,c.id,c.status,c.band,false,false,false,v.outcome ${visits} WHERE ${inPeriod(ctx.period, sql`v.actual_date`)}
) work JOIN app_user u ON u.id=work.engineer_id GROUP BY u.id,u.display_name ORDER BY u.display_name,u.id`;
}
