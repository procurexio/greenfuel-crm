# GreenFuel acceptance worksheet

Use an isolated approved test installation with mock delivery. Record build, date, tester, browser and width (320, 768 or 1280). Keep a separate copy per run. Use invented contacts, two active plants P and Q, two P engineers, one employee per remaining role and a dealer routed to P. Use separate cases unless a row references another. Check direct URLs as well as navigation. Record Pass, Fail or Blocked and a sanitized reference in each row.

| ID and role | Example data | Action | Expected result | Pass/Fail | Remarks |
| --- | --- | --- | --- | --- | --- |
| 1 IT | P, Q, model M | Create plant admins, state, zone and model. Open operations, history and policies | Global visibility, audited governance, no routine assignment | | |
| 2 Plant Admin | P, Q, shared customer | Create P staff and dealer. Try Q URLs and editing shared identity | Local changes only. IT owns shared profile and transfers | | |
| 3 Plant Admin | M, 00-A 1 | Add customer and unit inline. Repeat identical serial then vary case | Exact duplicate refused, case distinct, formatting retained | | |
| A Plant Admin and engineer | P case from 3 | Assign, schedule, inspect, record serial, repair and parts remarks, resolve at site. Admin closes | One assignment notification, ordered history, frozen SLA and closure report | | |
| B1 Engineer and Plant Admin | New P complaint | Assign, visit, recommend RTP, request and approve | Decision and recommending visit linked, plant queue updated | | |
| B2 Plant Team | B1, external GRN | Schedule and complete pickup, gate receipt, verify serial, enter GRN and hand over. Repeat on another case via drop-off | Drop-off needs no pickup. One GRN and handover per return | | |
| B3 BRC | B2 | Diagnose, wait for parts, resume, consume parts, complete repair, pass QC and mark ready | Job shows formal consumption and latest QC | | |
| B4 BRC and Plant Admin | B3, DC and tracking | Enter DC, plan courier, dispatch, confirm delivery. Admin closes | Duplicate dispatch blocked, delivery precedes closure, reports agree | | |
| C Engineer | Scheduled visit | Record unavailable, reschedule and inspect with different observed serial | No fabricated inspection, discrepancy retained, registry unchanged | | |
| D Admin and engineer | RTP request | Reject with reason, revisit, request again and approve | Prior rejection retained | | |
| E BRC | Repair completion | Fail QC, try dispatch, rework, complete and pass again | Dispatch blocked until fresh QC and readiness | | |
| F Dealer and Plant Admin | Opted-in dealer, no serial | Submit by code and QR, revoke QR, verify customer and unit, assign | Old QR rejected. Routing fixed. Known serial needs a linked unit. Unknown serial follows inspection sequence below | | |
| G Plant Admin | Two engineers | Transfer active cases, deactivate former engineer and revisit link using old session | Access denied, prior work retained, obsolete mail skipped | | |
| H Plant Admin | Closed A and B | Register repeat for A. Reopen B with reason and close again | New reference and clock for repeat. B counts closed time and retains both closures | | |
| I IT and Plant Admin | Overdue P and Q cases | Compare dashboards and 21 reports. Escalate P, follow up, resolve. Export filtered month | Scoped results, Kolkata boundaries, unmapped bucket, text serials, over 2,000 rows refused | | |
| J All employees | Five sessions | Refresh, follow authorized links, try another role's routes and export, sign out and revisit | Correct dashboard, no unauthorized data, revoked session denied | | |

Log defects with ID, scenario, role, steps, expected and actual result, severity, sanitized evidence, owner, fix revision and retest. Stop a scenario on disclosure or record loss. Keep requests for new policy separate. GreenFuel process owners and IT record dated acceptance or rejection against a revision after critical defects are resolved and exceptions explicitly accepted. UAT sign-off does not authorize deployment.

## Phase 25 operator run

Use the local web app at http://127.0.0.1:3000 with delivery disabled and no worker. Start with npm.cmd run dev. Stop with Ctrl+C. Use separate browser profiles. Never share the existing administrator password. Keep all demo references private and choose an unused prefix for each run. Operator setup and automated test success are separate from acceptance.

1. IT performs row 1 with U25P, U25Q, U25Z, U25S and U25M. Use the existing authorized IT operator and new plant admins with private unique passwords.
2. P admin performs rows 2–3. Add two engineers, a Plant Team employee and a BRC employee. Use example.invalid mailboxes. Create customer U25 Demo, dealer U25D, units 00-U25-A and 00-U25-B. Add a missing customer and unit inline. Leave separate cases new, assigned, scheduled and pending RTP using normal actions. Check Pending Complaints and reassignment.
3. Use A on a mobile viewport. Record inspection, repair and parts remarks.
4. Use C including attempt remarks and a new appointment.
5. Use B1–B4 for pickup and drop-off. Compare the visit, GRN, repair, QC, DC and delivery references.
6. Use D, E, G and H. Also record a failed pickup and reschedule before collection. Stop for review on serial mismatch.
7. Use F at /dealer/complaint. Rotate the QR and check both old and revoked credentials. Loopback QR links require a scanner on the same PC. A separate phone needs an approved isolated HTTPS environment. Leave serial blank, verify customer, assign and record observed serial as Further Visit Required. Confirm repair and further scheduling are blocked until Plant Admin verifies the exact serial. Resume visits. Repeat with known serial and confirm no early assignment.
8. Use I and J. Compare pending counts, SLA, escalations, monthly state and zone views and Excel. Review delivery history only. No live sending or historical replay.

Record each run in UAT_FEEDBACK.md. Leave time-dependent scenarios blocked when examples are unavailable. Do not backdate system events.
