# Changelog

## Onboarding

New employees get one path: invitation, password, app, sign-in, and a welcome for their role that is confirmed once for web and app. The page of an employee shows how far they are. The installation page has the look of the sign-in pages and a QR code for the phone. Added the page Mobile app for versions and push messages. After a migration on development the script goes on to the administrator. An open page now shows the current state when you come back to it, unless a form is being filled in. Web and app use the same names. Requires migration 0026_onboarding. See ADMINISTRATOR.md.

## Fixed: pages frozen by a release build

A build without DATABASE_URL, as DEPLOYMENT.md asks for, stored "go to login" as the finished page of Employees, Plants, Zones, States, Complaints, Pending, Approvals, My complaints, Reports, Activity log and System. Nobody could have opened them in production. `viewer()` now reads the cookie before anything else, and a unit test keeps it so. Development was never affected. Also updated two smoke tests and the queue test, which no longer matched the screens. No migration.

## Mobile app, stage 1

Added `/api/v1` for the employee app, push messages as a second channel of the bell (switched off), app versions, personal installation links and the page /install. Moved the complaint and visit commands out of the server actions so that web and app share them. The web pages did not change, except for the Mobile app card of an employee. Requires migration 0025_mobile_app. See MOBILE_API.md.

## Phase 25E

Added a sign-in code by email for the administrator and developers, and the Developer role with a System page for health and errors. The administrator's email, login ID and password are now set only on the server. Fixed a shared email being accepted when its owner was deactivated: the database now refuses it. Each employee has one role, with Change role instead of Add role. The employee list is grouped by plant and role. Every Add form opens in a window with steps. A plant with open complaints cannot be switched off, and a dealer with a phone or email in use needs a confirmation. Replaced first-admin, bootstrap-admin and bootstrap-production with accounts, local-accounts and production-accounts. Requires migrations 0023_developer_role and 0024_account_security.

## Phase 25D

Added printable job sheet, GRN and delivery challan, a visit calendar, a read-only tracking page for customers and dealers with emails, customer ratings, serial number scanning and an activity log. Added security headers, limits per person on search, photos, notes, password links and report downloads, and separate Nginx limits for public pages and staff. Dashboard labels no longer use RTP and DC. Removed outdated drafts from DATABASE.md and API.md. Requires migration 0022_customer_care.

Every list is now paged with the same controls: My work, bell, search, case history, notes, photos, emails, visits, activity of a record, roles, sign-ins, customer lookup, calendar engineers and dashboard tables. Search and bell now reach every result, not only the first ones. No migration.

## Phase 25C

Added the notification bell, search from any page, and photos and notes on cases. Employees now choose their own password from a one-time link for invitations, resets and forgotten passwords. Administrators no longer enter passwords. Rewrote all emails with one clear layout. Removed Account from the sidebar. Screens now say Repair Centre and Plant repair throughout. Requires migration 0021_case_tools and CRM_STORAGE_DIR in production.

Replaced seventeen migration scripts and admin-grants.ps1 with scripts/migrate-local.ps1. Removed unused code, the Phase 13 handoff, the first schema draft and outdated screenshots. Condensed the progress log, roadmap, handoff and README.

## Phase 25B

Fixed workflow dead ends for unknown, mismatched and unlinked serials, repair review, reopened site repairs and failed deliveries. Added cancellation and settlement. Fixed database times shifted by 5 hours 30 minutes on servers set to Asia/Calcutta. Added automatic retry for write conflicts. Rebuilt the interface for all roles around My work and a single next step. Requires migration 0019_decisions.

Employees can sign in with a login ID or an email address. Emails must be unique among active employees. Added the CRM logo and browser icons. No migration for these two changes.

Added the profile menu with profile, password change, sign-ins and settings. Moved Sign out into it. Requires migration 0020_own_password. Queries inside a transaction now run in order, which removes the pg client.query() deprecation warning.

**[Phase 26A](PRODUCTION_RUNBOOK.md)** Added Windows operations templates, stricter production environment checks and a shared PostgreSQL login budget. No migration required.

## U25 demonstration

Recorded partial operator confirmation of the unknown-serial workflow and handoff to independent testing. U25 demo prepared through local CRM screens. Added a reference worksheet and missing-serial walkthrough. No application, dependency or migration changes.

## Phase 25

Updated Prisma transitive dependencies, added the approved dealer inspection path and migration 0018, and prepared local UAT, feedback, role guidance and production gates.

## Phase 24B

Invalid delivery filters now reset with an explicit warning after authorization. Long delivery identifiers wrap. Added tablet coverage, direct engineer route checks, redirect testing, dealer assignment eligibility and offboarding regressions. Added UAT worksheet and dependency review.

## Phase 24A

Added internal notification policies, transaction-linked delivery records, threshold scanning, scoped Email Notifications history, recovery controls, protected login destinations and private previews. Migration 0017_notifications adds per-recipient uniqueness and links existing assignment deliveries to complaints.

## Phase 23

Added role dashboards, monthly and geographic analytics, scoped operational reports and bounded Excel exports. No schema changes.

## Phase 22

Added filtered pending workload counts, stage and total ages, accessible queue indicators, engineer prioritization and plant-scoped escalation history. Assignment emails remain unchanged.

## Phase 21

Added the submission-only dealer portal, local QR preview and download, rotation and revocation, automatic scoped routing and Plant Admin verification queues.

## Phase 20

Added manual delivery confirmation, pending and closed review queues, historical SLA snapshots, controlled reopening and repeat registration from verified history.

## Phase 19

Added external challans, courier preparation, confirmed physical dispatch, scoped shipment history and pending delivery queues.

## Phase 18

Extended BRC Incoming with diagnosis, repair cycles, parts waits and usage, QC, review holds and dispatch readiness. Added scoped repair monitoring and service history.

## Phase 17

Added Plant Operations and BRC incoming queues, pickup and drop-off history, gate checks, external GRNs and controlled handover.

## Phase 16

Added RTP submission, plant review, rejection and subsequent requests, protected history, serial warnings and the approved return reference. New email routes remain disabled.

## Phase 15

Added repeated visit scheduling, mobile reports, serial observation review, previous product service, status filters and transfer-safe history. Added migration 0009 and docs/HANDOFF.md.

## Phase 14

Added assignment and reasoned transfers, employee offboarding checks, scoped My Complaints, history, delivery warnings and recovery. Reused the existing SMTP worker and outbox.

## Phase 13

Added manual complaint intake, inline customer and unit registration, pending identification, scoped search and details, versioned editing, status history and provisional aging. Added guarded migration 0007 and focused tests.

## Phase 12C

Added scoped, paginated registration links to customer and dealer details, registration history on units and the Phase 13 design handoff. No operational workflows or new database structures.

## Phase 12B.2

Added verified physical units, case-sensitive global uniqueness, registration scope, optional purchase information and audit history. Identity and initial associations are locked.

## Phase 12B.1

Added the central product catalog, IT-only model management, read-only plant reference views, model audit history, incremental SQL and synthetic tests.

## Phase 12A.1

Delegated operational staff, linked customer and routed dealer administration to Plant Admins. Restricted shared profile changes, role grants, scoped activity and routing. Preserved global plant and geographic governance and the existing database schema.

## Phase 12A

Added customer and dealer directories, read-only plant visibility, explicit routing, shared contact warnings, status checks, transactional audit history and restricted migration tooling. Active customer links and dealer routes protect plant deactivation. Active profiles protect state deactivation.

## Phase 12A.0

Added independent zone and state administration with immutable codes, status confirmation, database search and pagination, transactional activity history and restricted grants. Shared plant presentation now also supports geographic records.

## Sidebar loading fix

Removed the app-wide loading text that replaced the workspace on each sidebar click. Added delayed link feedback and desktop and mobile regression coverage.

## Phase 11B

Added the employee directory, onboarding, profile and email editing, audited multi-plant role administration, account status and session revocation with restricted local grants.

## Phase 11A

Added protected plant directory, forms, lifecycle confirmations and recent audit history. No schema or package module changes.

## Phase 10B

Added stored employee email, incremental delivery outbox, mock-tested retries and lease recovery, guarded manual SMTP tools, responsive text and HTML templates and operator guidance. No production deployment or business workflow.

## Phase 10A

Added protected Home, current scope cards, responsive navigation and role and browser regression coverage.

## Phase 09B.3

- Applied the reviewed migration and runtime grants on both isolated local targets. Added guarded PowerShell workflows and expanded PostgreSQL integration coverage.
- Replaced the development shell with responsive employee sign-in, a protected account view and fixed redirects. Added keyboard, mobile and synthetic browser authentication checks.

## Local PostgreSQL provisioning

- Recorded separately approved loopback HBA isolation, added a guarded one-time psql script with interactive password setup, and added read-only role checks before migration.

## Local PostgreSQL preflight diagnostics

- Split the listener preflight's generic error into named SQL checks, strict native output validation and distinct failure categories. Added read-only comparison mode and Windows PowerShell regression coverage. Recheck all port owners and the restarted service PID.

## Phase 09B.2 preflight — 25 Dec 2026

- Added local PostgreSQL 17.12 workload, listener, backup and rollback instructions. No database settings changed.
- Recorded the reported Windows 11 Pro host, preliminary capacity, read-only operator checks, listener discrepancy and outstanding database TLS requirement.

## Phase 09B — 25 Dec 2026

- Prepared isolated local role provisioning, test-first migration configuration, interactive local administrator bootstrap and opt-in database acceptance coverage. Hardened global grant creation in the unapplied migration.
- Separated local, test and production environment validation. Added the Windows Nginx and win-acme runbook and an inert proxy template. No server changes or migrations.

## Phase 09 employee authentication — 25 Dec 2026

- Added employee sign-in and sign-out, administrator-only internal provisioning and deactivation services, server policies, credential hashing and revocable session storage.
- Scoped the executable schema to eight models and added review-only migration SQL. Preserved the full design draft.
- Added isolated local database configuration, policy and service tests, and sign-in page smoke coverage. Live authentication and database tests await migration approval.

## Local development foundation — 25 Dec 2026

- Initialized the local App Router shell, strict TypeScript, Tailwind, shadcn/ui source and pinned npm tooling.
- Added optional local environment validation, Vitest coverage and desktop/mobile Playwright smoke tests.
- Copied the historical Prisma draft to a validation candidate. Documented open decisions and database constraints. No database or business workflow changes.

## Database design review — 25 Dec 2026

- Recorded acceptance of the preliminary relational baseline and ten provisional recommendations.
- Added the 33-model Prisma design artifact, field dictionary, domain diagrams, authentication review, transaction rules and PostgreSQL constraint plan.
- Removed redundant notification recipient storage from the proposal. Added visit inspection state and per-job repair event ordering. No runtime or database change.

## Documentation baseline 2.0 — 25 Dec 2026
- Incorporates latest GreenFuel answers reported by Aman.
- Distinguishes Application Administrator (global visibility/governance) and Plant Admin (operational authority).
- Plant Admin approves RTP; BRC owns final dispatch and formal spare records.
- Unit serials unique; original reported and observed serials retained separately.
- SAP invoices remain external; after-sales Delivery Challan workflow; exact issuing details pending.
- Manual complaint channels, dealer code/QR submission, SLA age bands 0–2/3–5/6–7/8+.
- Added review-ready proposed data model, workflow, permission matrix, API outline, testing plan and Codex instructions.
- No code, schema migrations or deployment performed.

## Historical baseline
- Scope v1.1 approved: responsive website, mobile browser for engineer; actual SN, unavailable customer, repair/parts remarks, BRC formal spares.
- SRS v1.0 draft detailed workflow. Where it differs, REQUIREMENTS.md and confirmed decisions in this documentation kit supersede it.
