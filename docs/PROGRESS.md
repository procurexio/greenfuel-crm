# Project progress

Read this first for what works today and what is next. Older phase logs are in Git (`git show 3bbb771:docs/PROGRESS.md`).

## Now: Phase 25D, 29 December 2026

On main after 8040d4b. Paging is not committed yet. Built, not yet accepted by GreenFuel.

- Job sheet, GRN and delivery challan as A4 pages for print or PDF.
- Visit calendar for engineers, Plant Admins and IT.
- Public read-only tracking page, emails to customer and dealer, one rating per closed case.
- Serial number scanning where the browser has a barcode reader (Chrome on Android).
- Activity log for IT and, for their own plants, Plant Admins.
- Security headers, limits per person, new Nginx limits.
- Paging on every list, with two shared components.

Migration 0022_customer_care is needed. The app does not work without it.

### Checks run

On an isolated PostgreSQL 16 copy with all 22 migrations and the restricted grants: every database suite except the browser part of Admin, the unit tests that need no module mocks, and a click-through in Chromium of a complaint from dealer form to closure, the new pages at phone and desktop width, the three papers as PDF, and scanning with a simulated camera. In the project folder: Prettier, ESLint and strict TypeScript. On the running development server: the public pages, the security headers, and that signed-out visitors are sent away from the new pages.

Not run: `next build`, the real Vitest and Playwright runners (a stand-in ran the suites), the PowerShell scripts, the Nginx template, live email, and scanning on a real phone.

### Next action

1. `scripts/migrate-local.ps1 -Stage test -Operation Migrate`, then the Signin, Cases and Customer suites in `scripts/test-access.ps1`.
2. The same script with `-Stage development`. Restart `npm run dev`.
3. `npm run verify`.
4. Set DEALER_QR_KEY and EMAIL_TEST_RECIPIENT in .env.local, then check a tracking email.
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
| 25C | Bell, search, photos, notes, password links, clearer emails, one migration script |
| 26A | Production preparation: Windows templates, target checks, shared login limit. No production operation has been performed |

## Open

- GreenFuel confirmation of the 25B to 25D rules (UAT_FEEDBACK.md D2 to D8).
- Warranty and paid repairs, ownership transfer, holidays and SLA holds, a second dispatch, spare parts stock.
- ExcelJS dependency chain: two high and one moderate audit finding (PRODUCTION_READINESS.md).
- `npm run build` ran out of memory on the development PC in Phase 26A. `npm run build -- --webpack` passed.
