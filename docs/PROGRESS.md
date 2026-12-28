# Project progress

Read this first for what works today and what is next. Older phase logs are in Git (`git show 3bbb771:docs/PROGRESS.md`).

## Now: Phase 25C, 29 December 2026

On main from 2c82d0a. Built, not yet accepted by GreenFuel.

- Profile menu with profile, password, sign-ins, settings and sign-out. Account is no longer in the sidebar.
- Employees choose their own password from an emailed one-time link (invitation, reset, forgot password). Without email the administrator gets a link to pass on.
- Notification bell, search from any page, photos and notes on every case.
- All emails rewritten in plain words with one layout.
- One script, `scripts/migrate-local.ps1`, replaces the seventeen per-migration scripts. Dead code and outdated documents removed.

Migrations 0020_own_password and 0021_case_tools are needed. The app does not work without 0021.

### Checks run

On an isolated PostgreSQL 16 copy with all 21 migrations and the restricted grants: the Decisions, Complaints, Assignments, Visits, Rtp, Returns, Portal, Sla, Reports, Mail, Throttle, Signin and Cases database suites, and a click-through in Chromium of invitation, first password, sign-in, photo upload, notes, bell and search at phone and desktop width. In the project folder: Prettier, ESLint and strict TypeScript.

Not run: `next build`, the real Vitest and Playwright runners (a stand-in ran the suites), the PowerShell scripts, and live email.

### Next action

1. `scripts/migrate-local.ps1 -Stage test -Operation Migrate`, then the Signin and Cases suites in `scripts/test-access.ps1`.
2. The same script with `-Stage development`. Restart `npm run dev`.
3. `npm run verify`.
4. Turn on email locally for one approved address and check an invitation. See NOTIFICATIONS.md.
5. Collect GreenFuel's answers to the open rules in UAT_FEEDBACK.md.

## Delivered so far

| Phase | What it added |
|---|---|
| 09 to 11 | Employee sign-in, revocable sessions, roles and plant scope, plants and employees administration, email outbox |
| 12 | Zones, states, customers, dealers, product catalog, product units with fixed serial numbers |
| 13 to 14 | Manual complaint intake, assignment and transfer, engineer queue |
| 15 to 16 | Site visits, serial observations, plant repair requests and approval |
| 17 to 19 | Pickup and drop-off, gate, GRN, handover, diagnosis, repair, quality check, challan, dispatch |
| 20 | Delivery, closure, reopening, repeat complaints |
| 21 | Dealer QR and code intake |
| 22 to 23 | SLA monitoring, escalations, dashboards, 21 reports with Excel |
| 24 | Notification registry, outbox worker, application review |
| 25 | U25 demonstration data, unknown-serial inspection |
| 25B | No dead ends in the workflow, one next step per person, new interface, India time fix |
| 26A | Production preparation: Windows templates, target checks, shared login limit. No production operation has been performed |

## Open

- GreenFuel confirmation of the 25B and 25C rules (UAT_FEEDBACK.md D2 to D7).
- Warranty and paid repairs, ownership transfer, holidays and SLA holds, a second dispatch, spare parts stock.
- ExcelJS dependency chain: two high and one moderate audit finding (PRODUCTION_READINESS.md).
- `npm run build` ran out of memory on the development PC in Phase 26A. `npm run build -- --webpack` passed.
