# GreenFuel reporting

## Access and dashboards

Application Administrators have global oversight and current organization totals. Plant Administrators see their authorized active plants. Only these roles get Reports and Excel. Each query and export checks current access. Selecting a plant can only narrow scope.

Field Engineers see current open assignments. New means Assigned status. Scheduled visits through today are shown as awaiting reports. Plant Team sees approved returns in its plants. Scheduled pickups have an expected date on the current plan. Failed attempts count events on open returns. BRC requires handover and active plant membership. Cards can overlap. Operational links open live queues across all dates. Workload and aging imply no performance score.

## Periods and metrics

All dates is the default. Current month, previous month, current year and custom dates use Asia/Kolkata, from local midnight through the end of the last selected day. Business dates remain calendar dates. Search matches reference, customer, model or serial. Plant, source, current status, current or frozen SLA and snapshot geography filter cases before aggregation.

| Reports | Period and counting rule |
| --- | --- |
| Complaint lifecycle, pending, waiting for parts, repeat | One row per registration. Pending and waiting use current status. Repeat requires a previous reference. Related activities are summarized, with separate detail reports. |
| Closure events | Every close counts. Distinct complaints are shown separately. Reopening retains earlier closes. Only currently closed lifecycle rows show final registration-to-closure hours. |
| Monthly activity and monthly geography | Each event belongs to its own month. Count registrations, repeats, closures, distinct complaints closed, distinct site resolutions by visit date, distinct plant-repaired cases by completion date and confirmed deliveries by actual date. Omit months without activity. |
| Plants, states, zones, SLA summary | Registration cohorts grouped by plant, geographic snapshot or SLA with current open, closed, repeat and SLA counts. |
| Engineer workload | Assignment counts use the registration cohort. Assigned means unended, unresolved excludes closed cases. Ended assignments and transfers are separate. Visit metrics use actual visit date and the engineer on the visit assignment. Unavailable attempts are separate from completed visits. |
| Assignment history, field visits | Each assignment start or actual reported visit. |
| RTP requests, collection and receipt | Each request by submission date, each movement by actual date or recording time for plans. |
| Repair history, parts used by plant and model, quality control | Actual event date. Completion rows measure calendar days from handover. Each failed QC requires rework. Only formal consumption events count toward quantities grouped by plant, model, part and unit. Diagnosis requests, waits and field notes are excluded. |
| Dispatches, deliveries | Dispatch timestamp or confirmed delivery date. |
| Escalations | Each escalation event by recording time. |

Dashboard totals show the current state of registrations in the period. They cannot reconstruct month-end backlog. Home previews 12 active months, eight plant or geographic groups and eight engineers. Full reports paginate all groups.

Use exact historical state and zone names or Unmapped. Snapshots retain independent directory selections and public intake state text. Renames leave history unchanged. No state-to-zone or plant-to-zone mapping is inferred.

SLA counts completed 24-hour periods from registration. Within SLA covers days 0–2, approaching overdue 3–5, overdue 6–7 and critical delay 8+. Closure freezes the snapshot. Reopening includes closed time. Repeats start independent clocks. No holiday or hold deductions apply.

## Excel

Reports shows 25 rows per page. Excel includes all matching rows up to 2,000. Narrow filters above that limit. One sheet per report includes period, generation time, totals, frozen headers and filters. Text remains literal, including leading zeros and formula-like values. Quantities beyond Excel precision remain text. Lifecycle exports include customer names and omit contact details. Security fields and private paths are excluded. Audit events record authorized generation requests.

Run the focused Reports suite on the approved retained test fixture after synthetic visit, return and SLA scenarios. Validate production-scale volumes and review sample workbooks before release.