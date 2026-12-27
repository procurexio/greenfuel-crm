# GreenFuel acceptance worksheet

## U25 operator worksheet

Use these actual local cases in place of the illustrative examples below. Only synthetic references belong here. Sign in at http://127.0.0.1:3000/login. Use Account to verify your plant before each step. Use a private copy of this table for each run. Log dated results and corrections in UAT_FEEDBACK.md. Complete offboarding last.

| Key | Operator | Login | Plant | First screen to check |
| --- | --- | --- | --- | --- |
| IT | Existing Application Administrator | Existing private ID | Global | Plants and Reports |
| N | Plant Admin | u25.north | U25P North | Complaints |
| S | Plant Admin | u25.south | U25Q South | Complaints |
| E1 | Field Engineer | u25.fe1 | North | My Complaints |
| E2 | Field Engineer | u25.fe2 | North | My Complaints |
| T | Plant Team | u25.team | North | Plant Operations |
| B | BRC | u25.brc | North | BRC Incoming |
| Dealer | External | No login | U25DN North | /dealer/complaint |

IT verifies U25Z, U25S and models U25M and U25X. N searches the complaint reference. Cases 01–05 start assigned to E1. Assign other manual cases before scheduling. S should find none of the North references and should see dealer U25DS. Check filters, Excel and notification history without starting the worker. The physical unit code matches each manual case key prefixed with U25-. The two dealer submissions start unlinked.

| ID | Module | Reference | Operators | Action | Expected | Feedback | Pass/Fail | Correction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 01 | Site repair | GF-050D710DFD894CEB | E1 → N | Schedule, inspect the matching unit, enter findings, repair and parts remarks, resolve at site, then close. | History and frozen SLA remain visible. | Pending | — | — |
| 02 | Plant repair | GF-F9F6F93F71984548 | E1 → N → T → B → N | Recommend and request RTP, approve, schedule and record pickup, verify at gate, enter GRN and hand over. Diagnose, repair, record parts, pass QC, register DC, plan and dispatch by courier, confirm receipt and close. | One linked chain from visit to closure. | Pending | — | — |
| 03 | Unavailable | GF-77632A1496D64842 | E1 | Schedule, record Customer Not Available with remarks, schedule again and inspect. | Both attempts remain, with no invented inspection. | Pending | — | — |
| 04 | RTP decision | GF-CA7B6E2CE5AE4463 | E1 → N | Request RTP. Reject with reason. Revisit and request again. Approve the second request. | Both decisions remain visible. | Pending | — | — |
| 05 | Rework | GF-D448895C60C2432B | E1 → N → T → B | Follow 02 via drop-off. Record parts wait, complete repair, fail QC and check dispatch is blocked. Rework, complete again and pass QC. | Only latest passed completion permits readiness. | Pending | — | — |
| QR | Dealer QR | GF-8ACAEFFCA4F34621 | Dealer → N | View U25DN QR. Check routed case. Verify customer and register U25-QR with U25M. Assign. Rotate and revoke only after other portal tests. | North receives case. Old credential stops working. | Pending | — | — |
| Unknown | Dealer inspection | GF-36358A9FB1A54864 | N → E1 → N → E1 | Use the missing serial steps in USER_GUIDE.md with U25-OBS-07 and U25M. | Inspection permitted. Service waits for exact verification. | Pending | — | — |
| 06 | Transfer | GF-3E90F39D56F9490F | N → E1 → E2 | Assign E1, then transfer to E2 with reason. Refresh both queues. | E1 loses access and transfer history remains. | Pending | — | — |
| 07 | Offboarding | GF-EF1F2821D7BC48AC | N → E2 | Run last. Assign E2, check deactivation is blocked, transfer every open E2 case to E1, then deactivate E2. | Old session denied. No open work lost. | Pending | — | — |
| 08 | Repeat | GF-F536EFD3385C4A4B | N → E1 → N | Assign, complete 01 workflow and register a repeat from the closed original. | Distinct reference and independent SLA linked to original. | Pending | — | — |
| 09 | Reopen | GF-7EB1405D7434481C | N → E1 → N | Complete 01 workflow, reopen for premature closure with reason and review again. | Original closure retained. Elapsed time includes closed interval. | Pending | — | — |
| 10 | Overdue | GF-5D461EF6157C46B3 | N | Leave open six elapsed days. Check Pending Complaints and raise an escalation with reason. | Red band and single open escalation. | Pending | — | — |
| 11 | Critical | GF-C6796B0A11A04719 | N | Leave open eight elapsed days and compare dashboard and SLA report. | Critical Red with continuous aging. | Pending | — | — |
| 12 | Serial discrepancy | GF-19290F03680B4B93 | N → E1 | Assign and record a different synthetic serial during inspection. | Mismatch retained. Registered identity unchanged. | Pending | — | — |

Use an isolated approved test installation with mock delivery. Record build, date, tester, browser and width (320, 768 or 1280). Keep a separate copy per run. Use invented contacts, two active plants P and Q, two P engineers, one employee per remaining role and a dealer routed to P. Use separate cases unless a row references another. Check direct URLs as well as navigation. Record Pass, Fail or Blocked and a sanitized reference in each row.

| ID and role | Example data | Action | Expected result | Pass/Fail | Remarks |
| --- | --- | --- | --- | --- | --- |
| 1 IT | P, Q, model M | Create plant admins, state, zone and model. Open operations, history and policies | Global visibility, audited governance, no routine assignment | | |
| 2 Plant Admin | P, Q, shared customer | Create P staff and dealer. Try Q URLs and editing shared identity | Local changes only. IT owns shared profile and transfers | | |
| 3 Plant Admin | M, 00-A 1 | Add customer and unit inline. Repeat identical serial then vary case | Exact duplicate refused, case distinct, formatting retained | | |
| A Plant Admin and engineer | P case from 3 | Assign, schedule, inspect, record serial, repair and parts remarks, resolve at site. Admin closes | One assignment history entry (skipped without email), ordered history, frozen SLA and closure report | | |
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
