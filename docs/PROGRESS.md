# Project progress

Read this first for what works today and what is next. Older phase logs are in Git (`git show 3bbb771:docs/PROGRESS.md`).

## Now: Phase 25E, 29 December 2026

On main after 01174c6, not committed. Built, not yet accepted by GreenFuel.

- Sign-in code for the administrator and developers. Accounts above the plants only through the server script.
- One role per person, one person per email, both enforced by the database.
- Developer role with System (health, errors) and the activity log.
- Employees grouped by plant and role. Every new record opens in one kind of window.
- Paging on every list.

Migrations 0023 and 0024 are needed. The app does not work without them. 0024 may clear the administrator's email when an employee has the same one. Set a new one with AdminEmail before signing in.

### Checks run

On an isolated PostgreSQL 16 copy with all 24 migrations and the restricted grants: every database suite except the browser parts, the fresh-installation suite, 0024 on a database with shared emails and several roles, the accounts script in a terminal, and a click-through in Chromium of the windows, employee list, System and code page at phone and desktop width. In the project folder: Prettier, ESLint and strict TypeScript.

Not run: `next build`, the real Vitest and Playwright runners (a stand-in ran the suites), the PowerShell scripts, the Nginx template, and live email including a real sign-in code.

### Next action

1. `scripts/migrate-local.ps1 -Stage test -Operation Migrate`, then `scripts/local-access.ps1 -Stage test -Operation AdminEmail`, then the Signin, Cases and Customer suites.
2. `scripts/migrate-local.ps1 -Stage development -Operation Migrate`, then `scripts/local-access.ps1 -Stage development -Operation AdminEmail` and `-Operation AddDeveloper`.
3. `npm run dev`, sign in as administrator with a real code, then `npm run verify`.
4. Collect GreenFuel's answers to the open rules in UAT_FEEDBACK.md.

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
| 25C | Bell, search, photos, notes, password links, clearer emails, one migration script |
| 25D | Papers, calendar, tracking page, customer emails, rating, scanning, activity log, limits, paging |
| 26A | Production preparation: Windows templates, target checks, shared login limit. No production operation has been performed |

## Open

- GreenFuel confirmation of the 25B to 25D rules (UAT_FEEDBACK.md D2 to D8).
- Warranty and paid repairs, ownership transfer, holidays and SLA holds, a second dispatch, spare parts stock.
- ExcelJS dependency chain: two high and one moderate audit finding (PRODUCTION_READINESS.md).
- `npm run dev` ran out of memory once on the development PC when /system first opened. The file check of that page no longer points at the whole project and Turbopack now frees memory early. If it happens again, use `npm run dev -- --webpack`.
- `npm run build` ran out of memory on the development PC in Phase 26A. `npm run build -- --webpack` passed.
