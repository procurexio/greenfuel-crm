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
| F Dealer and Plant Admin | Opted-in dealer, no serial | Submit by code and QR, revoke QR, verify customer and unit, assign | Old QR rejected. Routing fixed. Assignment blocked until both verified | | |
| G Plant Admin | Two engineers | Transfer active cases, deactivate former engineer and revisit link using old session | Access denied, prior work retained, obsolete mail skipped | | |
| H Plant Admin | Closed A and B | Register repeat for A. Reopen B with reason and close again | New reference and clock for repeat. B counts closed time and retains both closures | | |
| I IT and Plant Admin | Overdue P and Q cases | Compare dashboards and 21 reports. Escalate P, follow up, resolve. Export filtered month | Scoped results, Kolkata boundaries, unmapped bucket, text serials, over 2,000 rows refused | | |
| J All employees | Five sessions | Refresh, follow authorized links, try another role's routes and export, sign out and revisit | Correct dashboard, no unauthorized data, revoked session denied | | |

Log defects with ID, scenario, role, steps, expected and actual result, severity, sanitized evidence, owner, fix revision and retest. Stop a scenario on disclosure or record loss. Keep requests for new policy separate. GreenFuel process owners and IT record dated acceptance or rejection against a revision after critical defects are resolved and exceptions explicitly accepted. UAT sign-off does not authorize deployment.
