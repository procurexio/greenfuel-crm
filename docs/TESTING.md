# Testing strategy and acceptance

## Phase 12C

Use the retained Admin suite to check customer sharing, dealer rerouting, global visibility, linked-unit navigation and real audit activity at mobile and desktop widths. No additional grants or migrations.

## Verified units

After separate stage approvals use scripts/migrate-units.ps1. Admin tests cover concurrent duplicates, preserved case, reference validation, historical selection, hidden dealer details after routing changes, immutable columns, rollback and responsive registration. Use synthetic references only.

## Catalog checks

Use scripts/migrate-catalog.ps1 with separately authorized test and development stages. Run the Admin suite against retained test fixtures after building. Exercise both catalog views, forged create routes, action denials, inactive history, restricted updates, rollback, code uniqueness and pagination.

## Phase 12A.1 verification

Run npm run verify and isolated Admin, Browser and mock Outbox suites. Delegation tests exercise direct action denials, mixed roles, scoped lifecycle, shared corrections, membership removal, duplicate protections, session invalidation and audited routing. Compare the IT and Plant Admin private previews. Preserve the retained fixture and never rerun empty-installation bootstrap on it.

## Contact administration

Use scripts/migrate-contacts.ps1 only for separately approved local stages after 0003. Verify mode is read-only. Run the Admin suite with the retained fixture for scoped reads, authorized links, rerouting, duplicate handling, denied writes, rollback and responsive UI. Run Browser and mock Outbox regressions separately.

## Geographic directories

After separate approval per stage use scripts/migrate-geography.ps1 -Stage test -Operation Migrate first. Stop on error and inspect history before any retry. Verify mode checks without granting. Build before running test-access.ps1 -Suite Admin against the retained test fixture. Inspect private zone and state previews at 320 and 1280 pixels. Run Browser and Outbox separately. Development requires independent approval after test acceptance.

## Phase 11B

The Admin suite now also verifies synthetic onboarding, login normalization, duplicate rejection, profile email, multiple plants, revoked sessions, inactive plant denial, denied password and role updates, protected global administrator, activity and direct browser access. Run only against the approved retained greenfuel_test fixture. Never use actual employee credentials or enable mail in these tests.

## Phase 11A

After building, run scripts/test-access.ps1 -Suite Admin with the test runtime password. The isolated Vitest suite uses retained synthetic identities, issues short-lived test sessions, starts a loopback Next server and checks Edge at 1280 and 320px. Sessions are revoked in cleanup. Synthetic records and audit history remain. Never rerun the initial empty database test on this fixture.

## Phase 10B

Run npm test for SMTP policy, TLS options, templates, validation and bounded errors. With approval run scripts/test-access.ps1 -Suite Outbox with the test runtime password. It verifies transaction rollback, retained fixture isolation, recipient storage, duplicate event contention, concurrent processing, stale lease fencing, temporary and permanent failures, deactivation and denied deletion. It never calls SMTP. Real SMTP acceptance is a separate interactive procedure in [notifications](NOTIFICATIONS.md).

## Phase 10A

Run npm run verify with PLAYWRIGHT_CHANNEL=msedge. The optional test-access.ps1 -Suite Browser covers the synthetic employee flow with Home and Account, Escape focus return and widths 320, 768 and 1280. It writes ignored private previews and retains disabled test employees. Do not rerun the original empty-database fixture.

## Phase 09B.3

The approved Edge run passed all four desktop/mobile cases in 25.5 seconds. Scope the generic failure assertion to the form because the Next.js route announcer also has the alert role. Both authenticated cases verified the production-build cookie flags, fixed redirect, current plant, refresh, logout, revoked-cookie replay and disabled account denial. Test credentials never come from the development administrator.

The isolated PostgreSQL test passed once against the empty migrated test fixture. It covers bootstrap contention, last-admin refusal, synthetic authentication, session expiry and revocation, deactivation, duplicate grants, plant scope, denied writes and audit rollback. It retains data. Do not rerun on this installation.

Use Edge for the two default desktop/mobile smoke cases. The other two Playwright cases are opt-in through the Browser procedure in [local setup](LOCAL_POSTGRES.md). They use random synthetic credentials, no tracing or screenshots, and deactivate the fixture without deleting it. Unauthenticated smoke tests check keyboard navigation, visibility controls, width and protected redirects. Manual development acceptance must use the operator's own browser without recording credentials.

Run `powershell.exe -NoProfile -NonInteractive -File .\tests\powershell\listener-preflight.test.ps1` from the repository root under Windows PowerShell 5.1. This standalone regression suite uses native child-process fixtures for stdout, stderr and exit status, exercises each SQL flag and tests missing, mixed-owner, busy and non-loopback socket states. It does not authenticate, edit files or restart PostgreSQL. See the [interactive diagnostic](LOCAL_POSTGRES.md) for the live operator check.

Phase 09B.2 passed authenticated loopback verification after restart. Local provisioning committed with exit 0. All four role checks passed and all eight cross-database attempts were rejected. Migration, database suite and credentialed browser checks remain pending. Keep actual administrator credentials outside automation, screenshots and traces.

Phase 09B separates configuration tests in tests/unit/stages.test.ts from the explicitly gated tests/database/employee.test.ts. Playwright forces CRM_ENV=test even when previewing a production-mode build. Vitest cannot select the production datasource. Use the [local acceptance sequence](LOCAL_POSTGRES.md) for real sessions and concurrent writes. The database suite is intentionally single-use on a fresh migrated test installation. Run the complete suite before requesting development approval. Browser smoke tests without credentials do not count as live authentication tests.

Phase 09 runs Vitest unit tests and Playwright browser smoke tests. See [progress](PROGRESS.md) for results. The acceptance matrix below remains a plan. Mocked service cases do not verify SQL or live login. Use synthetic records and the [isolated test database](LOCAL_POSTGRES.md) only after migration approval. Never test against production customer data.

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

Before production test shared login throttling or enforce an equivalent gateway limit. Current throttle is process-local. Validate proxy, TLS, backups, restoration, restricted roles and worker supervision. Profile deep pagination, full model/dealer option lists, report count plus data queries and per-case recipient queries in bounded SLA batches with representative volumes. No production load test performed.
