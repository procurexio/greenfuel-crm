# Testing strategy and acceptance

## What to run

`npm run verify` covers formatting, lint, types, unit tests and the build. Use `$env:PLAYWRIGHT_CHANNEL="msedge"` for the browser tests with installed Edge.

Database suites run on greenfuel_test only, with the runtime login. They keep their synthetic records. Migrate first with `scripts/migrate-local.ps1 -Stage test -Operation Migrate`, then

```powershell
scripts\test-access.ps1 -Suite Cases
```

| Suite | Covers |
|---|---|
| Decisions | Every blocked case and its way out |
| Complaints, Assignments, Visits, Rtp, Returns | Registration to delivery, with concurrency and scope |
| Portal | Dealer intake and verification |
| Sla, Reports | Ages, escalations, report totals and access |
| Mail, Outbox | Email routing, delivery, retries. Mock transport only |
| Throttle, Signin | Login limit, login ID or email, password change, invitation and reset links, own sessions |
| Cases | Photos, notes, search and bell: who may see and add, file names, limits, changed files |
| Customer | Tracking and rating links, customer emails, calendar, activity log, printed papers, paging of long lists |
| Admin | All of the above plus the administration screens in Edge. Build first |
| Browser | Sign-in, menu and sign-out in Edge |
| Database | Single use on a fresh, empty test database. Never run it on the retained one |

`tests/admin/scenario.ts` builds a plant, a team and a case at any stage. Use it for new workflow tests. `tests/powershell/listener-preflight.test.ps1` checks the PostgreSQL listener script without a database.

Never use real people, customers or credentials. Never enable live mail in a suite.

## Test layers
Unit (pure SLA, validation, workflow guards, authorization policy), integration (database transactions, uniqueness, scope, API and files), e2e (representative browser flows on desktop/mobile), UAT with GreenFuel process owners, deployment smoke/backup restore. CI should run lint, formatting check, typecheck, unit/integration and build; e2e on appropriate environment.

## Required acceptance coverage

| ID | Scenario | Expected outcome |
|---|---|---|
| T-01 | Plant Admin registers manual call/email/WhatsApp complaint | unique complaint ID, correct source, event history |
| T-02 | Dealer code/QR submit valid complaint | secure server dealer association; no internal read access |
| T-03 | Invalid/revoked QR, guessed code, repeated submission | safe failure/rate limit/dedupe, no record leakage |
| T-04 | Two units with distinct serials; duplicate SN create | distinguish units; DB rejects duplicate canonical SN |
| T-05 | Observed serial differs from reported | both retained, no mis-link/silent overwrite |
| T-06 | Assign and reassign complaint | one current assignment, history, one notice/event, former engineer cannot edit |
| T-07 | Customer not available | attempted visit and remarks saved, complaint open, no forced SN/evidence |
| T-08 | Repeat visit; site repair with parts remarks | all visits retained, engineer cannot add formal spare records |
| T-09 | Engineer submits RTP | pending approval; only scoped Plant Admin approves/rejects |
| T-10 | Pickup/customer drop-off and gate receipt | proper transitions, verification/GRN history, BRC handover |
| T-11 | BRC diagnosis, spares, QC failure then pass | repair history preserved; failed QC blocks dispatch |
| T-12 | Dispatch before QC / non-BRC dispatch | denied; authorized BRC dispatch records DC/courier/date after QC |
| T-13 | SAP invoice reference & after-sales DC | no local invoice generation; DC required per final policy |
| T-14 | Delivery + approved closure | evidence/dates/history preserved, SLA clock resolved |
| T-15 | Repeat complaint | new ID/date, old record unchanged, unit history linked |
| T-16 | SLA 0,2,3,5,6,7,8 days | green/green/yellow/yellow/red/red/critical red; same in UI/export |
| T-17 | Cross-plant or unrelated engineer ID guess | deny via server incl. files, reports and APIs |
| T-18 | App Admin global report and operational write attempt | global read works; no bypass of workflow roles |
| T-19 | Filters monthly/state/zone/plant + Excel | authorized row set, consistent status/SLA counts |
| T-20 | Concurrent assignment/status operation | stale conflicting update rejected, consistent audit |
| T-21 | Account deactivation, role escalation attempt | revoke access; reject unauthorized elevation |
| T-22 | Mobile field visit and dealer forms | usable at narrow viewport including errors/loading |
| T-23 | Backups/restore, migration dry run | data and attachments recovered, rollback verified |

## Definition of done
Acceptance criteria, role and scope checks, input validation, error/empty/loading states, appropriate tests and docs completed. Run repository commands and report actual results; record untested cases/risks. Never mark pending business rule as implemented or production-ready. Review diffs, UAT and secure deployment separately.

## Phase 24B review

Run npm.cmd run lint, format:check, typecheck (includes client generation), prisma:validate, prisma:format:check, test and build via npm scripts. After approval use scripts/test-access.ps1 with Admin, Browser and Outbox in separate processes against retained greenfuel_test. Admin includes workflow, 21 report queries, dashboard, portal and mock notification checks. Browser covers engineer sessions and direct navigation. Use UAT.md for human acceptance. Never run the empty-install bootstrap suite on retained data.

Full and omit-dev npm audit both reported six high and one moderate package findings. Prisma and @prisma/config bring effect and mysql2. ExcelJS brings unzipper and uuid. The app uses PostgreSQL and writes workbooks without importing archives. This limits exposure but does not clear advisories. Track GHSA-7589-6fvf-x4pw, GHSA-f763-mv98-7rv9, GHSA-2756-j7rr-9464 and GHSA-w5hq-g745-h8pq. Review patched dependency compatibility and rerun audit before deployment. Forced Prisma major upgrade and ExcelJS downgrade were rejected. ExcelJS archive dependencies also pull legacy glob, inflight, fstream and rimraf. Deprecation alone is not a vulnerability.

Login throttling is shared through PostgreSQL since Phase 26A. Before production validate proxy, TLS, backups, restoration, restricted roles and worker supervision. Profile deep pagination, full model/dealer option lists, report count plus data queries and per-case recipient queries in bounded SLA batches with representative volumes. No production load test performed.

## Mobile API

`tests/admin/mobile.test.ts` belongs to the database suites and runs with `scripts/test-access.ps1 -Suite Mobile`. It runs the routes for every role: access to records of others, repeated and changed keys, old versions, which notices become push messages, releases and invitations. No push and no email leaves the test. Tests of the app itself are in its own repository.
