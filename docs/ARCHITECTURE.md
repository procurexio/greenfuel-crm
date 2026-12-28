# System architecture

## Mobile app

A second client on the same modular monolith. `src/app/api/v1` holds thin routes, `src/features/mobile` shapes answers and describes forms, and the existing services keep all rules. Push is a worker beside the email worker. See MOBILE_API.md.

## Phase 25D

`features/tracking` holds everything the customer touches: `token.ts` signs the links, `service.ts` reads the status and takes the rating, `messages.ts` queues and sends. `messages.ts` also runs in the worker, so it uses relative `.ts` imports. `features/print`, `features/calendar` and `features/activity` only read.

Papers are normal pages with print styles. The browser makes the PDF, so no PDF library is needed. Scanning uses the browser's own BarcodeDetector and the picture never leaves the phone.

Security headers come from `next.config.ts` for every answer: the content policy allows only this site, no framing, camera for this site only, HTTPS only in production. `lib/server/limit.ts` counts requests per session in PostgreSQL. Nginx adds limits per address: strict for public pages, wider for staff.

## Phase 25C

The top bar is the same on every page: search, bell and profile menu. Search and bell use small GET endpoints, so they do not use up the write limit in Nginx. `cases/access.ts` answers which cases a person may open and is shared by search, bell, photos and notes. `notifications/server/notices.ts` writes bell notices in the same transaction as the event.

`lib/server/storage.ts` is the only code that touches files. Paths come from the database record and must match a fixed pattern. The file is written inside the transaction and removed if the save fails. `features/passwords` sends links directly through the SMTP transport after its transaction commits.

**[Phase 26A](PRODUCTION_RUNBOOK.md)** Login attempts consume a shared PostgreSQL intake_limit bucket before credential lookup, alongside process and proxy protections. Five attempts per minute per normalized login hash bucket. Collisions may share a budget. Storage failure blocks login.

## Phase 24A

Workflow services publish with audit history inside the authorized transaction. The notification registry, recipient resolver, fenced outbox worker and templates share one SMTP transport. Only the supervised worker scans for SLA thresholds.

## Phase 23

Home uses role-specific dashboard services. Reports and Excel share parameterized Prisma SQL, session scope, filters and SLA thresholds. Recharts 3.11.3 and react-is 19.3.1 handle chart presentation. ExcelJS 4.4.0 runs server-side only. See [Reporting](REPORTING.md).

## Registration history

The authorized contact query projects a bounded page of unit references inside its read transaction. Following a link performs a fresh unit authorization check. Timeline entries come from real audit events. Future service histories must join actual workflow sources by unit UUID and authorized complaint.

## Unit registry

The product-units module owns verified serial validation and plant-scoped reads. Separate database checks enforce global uniqueness and limit edit columns. Resolve associations in the registration transaction and recheck current visibility before projecting customer or dealer details. Future observations remain separate from verified identity.

## Product catalog

The products feature separates Zod commands, repository projections, transactional service authorization and presentation. The catalog has no plant owner. Future product-units commands must recheck model eligibility and independent unit registration permissions.

## Phase 12A.1 delegation

The policy map resolves staff.manage, customers.manage and dealers.manage against current plant grants. Page and action checks precede service checks. Each command reloads identity and tests the target, role and allowed fields inside a serializable transaction. Shared account checks use all current memberships. Only authorized memberships and scoped activity are presented. Scope applies before list counts, pagination, detail lookup and contact duplicate warnings.

## Contact administration

Customer and dealer commands and validation live in separate feature modules. Both use the shared directory reader, session scope, reference guards and profile controls. Serializable transactions include link changes, routing updates and their audits. No complaint or ownership operations occur here.

## Geographic directory boundary

The two directory routes use geography validation, queries and transactional commands. ReferenceView shares presentation with plant administration. Existing plant permissions and dependency checks remain in the plant service.

## Employee administration

The employee page and action both require access.manage. Read projections omit verifier and session columns. The service delegates onboarding and disablement to the existing auth service. Profile, access and revocation commands reload grants in a serializable transaction. Authorization is checked independently of navigation.

## Phase 11A

Administration pages validate the cookie and policy before fetching explicit projections. The shared workspace handles navigation. Server Actions pass selected commands to serializable services which resolve the administrator again and commit audit and mutation together.

## Phase 10B email boundary

The monolith owns a transactional PostgreSQL outbox. Future authorized assignment commands enqueue in their transaction. The separate bounded Node command claims work, validates recipient eligibility, renders both alternatives and delegates SMTP to the server-only transport. No broker, HTTP worker, or assignment workflow has been added. See [notifications](NOTIFICATIONS.md).

## Phase 10A workspace

The server-rendered Workspace resolves the viewer per request, including Account. A shared policy validates identity and grant shape. Only permitted destinations reach the mobile disclosure. Each future page and mutation must check its own policy. The client only controls disclosure state.

## Phase 09B.3 employee access

The root directs employees to /login. Server Components resolve the cookie through the auth viewer, service and repository on each protected request. /account requires a live identity. Signed-in employees visiting /login return to /account. Both destinations are fixed, ignoring external return URLs. The interactive form uses React action state over the existing Server Actions. Logout revokes the session before clearing its cookie. No second authentication provider or dashboard.

Aman approved the modular monolith on 25 December 2026 under [A-001](DECISIONS.md). The local application shell implements the foundation described below. Feature modules and production hosting remain pending.

## Preferred stack

- Next.js App Router with React and strict TypeScript. Tailwind CSS and shadcn/ui provide reusable controls. React Hook Form handles interactive forms. Zod validates inputs on the server even when a form validates locally.
- PostgreSQL with Prisma ORM and reviewed versioned migrations.
- Local employee passwords and opaque database sessions under A-013. Auth.js was evaluated and deferred. Application policies own authorization.
- Recharts for dashboards and ExcelJS for scoped exports.
- Vitest for unit and integration tests, Playwright for browser tests, ESLint and Prettier for code quality. Use Git and commit one package manager lockfile when initialized.
- A-014 and A-015 target an isolated supervised Next.js Node process on a shared Windows 11 Pro host behind Nginx, with win-acme for Let's Encrypt PEM certificates, private PostgreSQL and protected file storage. Development and testing stay on the local Windows PC. The reported production PostgreSQL SSL setting conflicts with required TLS verification. Keep deployment blocked until resolved.

## Architecture
```mermaid
flowchart TD
    U[Desktop and mobile browser] --> R[Next.js App Router]
    D[Dealer form] --> I[Public submission validation and dealer checks]
    I --> C[Restricted complaint intake service]
    C --> P
    R --> A[Auth / input validation / policies]
    A --> S[Feature services and workflow]
    S --> P[Repository / transactional data access]
    P --> DB[(PostgreSQL)]
    S --> F[Private attachment storage]
    P --> N[Audit and notification records in same database]
```

Next.js UI and API/server actions call shared server services; server components may call services directly rather than round-tripping through internal HTTP. All entry points use the same authorization and validation. The public dealer form must stay isolated from internal session routes and data queries.

## Design review — 25 December 2026

Keep one deployable application with feature boundaries. Assignment, complaint state, history and notifications share a consistency boundary. One relational transaction can protect these writes. The trade-off is a shared release and resource budget. Size exports, uploads and concurrent requests against the Windows host before committing to capacity.

| Boundary | Responsibility |
|---|---|
| Browser and presentation | Render authorized fields, mobile forms and accessible status labels. Keep database clients and secrets on the server. |
| Pages, actions and route handlers | Adapt requests and responses. Use separate schemas for public and staff inputs. Return only a reference on successful dealer submission. |
| Identity and policies | Derive the active staff identity on the server. Enforce action, plant, assignment and field scope on every service call, including reads, files and exports. Allow dealers only the submission capability. |
| Feature services | Own business commands, state transitions, retry handling and transaction boundaries. Share the SLA evaluator across dashboards and exports. |
| Data access | Apply scoped queries, explicit projections, foreign keys, uniqueness and version checks. Pass the same transaction through participating writes. |
| Infrastructure | Supervise the Node process behind HTTPS, protect private files, monitor failures and restore database and files together. Plan cleanup for failed uploads because database rollback cannot undo file writes. |

For example, reassignment checks Plant Admin scope and target engineer eligibility, verifies the current complaint version, ends the previous assignment, creates the next one and records history, audit and a unique notification for that assignment in one transaction. Roll back on conflict. A former engineer submitting an old visit form must fail the current assignment check at write time. Verify with T-06, T-17 and T-20.

## Module ownership

| Feature | Owns | Boundary |
|---|---|---|
| auth, users | Sessions, account lifecycle, roles and memberships | Resolve active identity and scope server-side. Global visibility grants no operational override. |
| master-data, product-units | Plants, regions, dealers, customers, categories, models and unique physical units | Preserve reported and observed serials on their source records. Never silently merge units. |
| dealer-intake | Dealer code or QR checks, submission validation, rate limits and retry protection | Expose only submission and acknowledgement. Routing and registration timing remain open. |
| complaints | Registration, public reference, current state, transition history and repeat links | Sole writer of complaint state. Repeat creates a separate case. |
| assignments, field-visits | Assignment history and individual visit attempts | Check current assignment on write. Site parts remain remarks. |
| rtp, plant-receipts | RTP requests and decisions, collection, gate receipt, GRN and handover | Plant Admin decides RTP. Plant Team records movement and handover. |
| repairs, spare-parts | Technician jobs, repair history, QC attempts, part catalog and formal usage | BRC records formal entries. Failed QC requires further repair. |
| dispatch | DC references, shipment and delivery evidence | BRC dispatch requires valid QC. Delivery and closure are separate events. |
| attachments | File metadata and private storage access | Authorize through the linked record for each operation. |
| audit, notifications | Change history and assignment notices | Persist alongside the business write. Deduplicate notices per assignment event. |
| reports | Scoped dashboard queries and workbook generation | Apply the same field scope, filters and SLA calculation to both outputs. |

The feature handling a command starts one transaction and passes it to participating server functions. For example, dispatch checks repair eligibility through repairs, writes shipment details and calls the complaint transition function within that transaction. The transition function validates the allowed state change and writes status history. A conflict rolls back all writes, including audit. Keep dependencies one-way by passing validated facts into the transition function. It never calls the initiating feature.

Use feature functions for cross-module writes. Keep queries focused and permit read-only joins for scoped reports. Avoid importing another feature's repository into UI or routes. These boundaries require no separate services, generic repository framework or message broker.

### Findings to reconcile before schema approval

| Source | Finding and design impact |
|---|---|
| FR-09, PERMISSIONS dealer footnote, API, O-05 | Clarify whether intake creates a complaint immediately or stages a submission. Define when a complaint reference is issued, who routes it and when registration occurs. |
| FR-10, DATABASE, O-04/O-05 | The entity list omits explicit SAP invoice reference, complaint date versus registration time, zone/state and historical contact/address details. Agree which values must remain as captured. |
| FR-19, WORKFLOW | The drop-off shortcut omits the receipt guard in the table. Require SN, condition and GRN verification for both arrival paths and retain separate handover evidence. |
| FR-16/17, WORKFLOW, O-03 | Confirm whether waiting for approval always means RTP. A separate approval type could require different evidence and owners. |
| FR-26, WORKFLOW, O-03 | The closed-state row groups repeat with reopen. Repeat always creates a new linked complaint and preserves the original. Reopen authority and effects remain open. |
| FR-07/13/22, DATABASE, O-06 | Decide pending identity, mismatch adjudication and replacement lineage before fixing unit link requirements. Keep intake, visit and receipt observations separate. |
| FR-25/29, WORKFLOW, O-01/O-03 | Separate delivery and closure. Confirm closure authority, pauses, calendar, timezone and reopen treatment before defining clock intervals. Only the bands are settled for SLA. |
| FR-06/27, DATABASE, O-02 | Confirm membership cardinality, regional ownership and cross-plant history visibility before fixing keys and scope filters. |

### Pre-installation checks

Review [deployment discovery](DEPLOYMENT.md) with the server owner under O-07. Confirm permitted Node hosting, proxy, database, identity provider, recovery, private storage, backups, staging and expected load. Verify compatible supported versions against official documentation before setup. Verify production configuration against the Windows host and official documentation before installation. Confirm attachment retention, report size and notification channels under O-08 before sizing storage and background work.

## Local foundation

The status page and root layout live in src/app. Shared shadcn/ui source lives in src/components/ui with the class merge helper in src/lib/utils.ts. Tailwind uses the PostCSS plugin and CSS theme variables. The local shell uses system fonts and no external services. Its styling is provisional pending branding.

Next configuration parses only declared server settings via src/config/environment.ts. Do not export parsed environment values through Next's client configuration. Vitest and Playwright discover tests/unit and tests/smoke respectively.

### Phase 09 employee access

The dynamic /login page and same-origin Next Server Actions use the server-side auth service. src/features/auth separates strict input schemas, identity projections, credential hashing, session tokens, cookie settings, throttling, policy, service and repository. src/lib/server/database.ts lazily creates a Prisma client with the PostgreSQL adapter. Neither the status page nor a missing session needs a database query. Secret material and database modules remain server-only.

The server issues a new 32-byte random token per successful login and persists only its SHA-256 digest. The host-only, HttpOnly, SameSite=Strict cookie expires after eight hours and uses Secure in production mode. HTTP is only for loopback development. Every session lookup verifies absolute expiry, revocation, active employee and current grants at active plants. No role claims in cookies. Logout revokes the row before removing the cookie. Password changes and account disablement also invalidate sessions in the proposed SQL. Revocation takes effect at the next lookup. It cannot cancel already completed work.

Login checks the verifier outside the transaction, locks and rechecks the account before writing the session and audit together. Privileged internal commands re-read the actor in a serializable transaction. A conflict fails closed. There is no account management UI or public provisioning action. Employees may type a login ID or an email address. A login ID match wins. An email works only while exactly one active account holds it. Creating, editing or activating an employee is refused when the email or login ID would point to someone else. Attempts by email also count against the login ID, so both share one budget. src/features/account holds the profile, password, sign-ins and settings pages. Password attempts there use the same budget as signing in. Settings are cookies per person and device, never permissions. src/lib/server/ordered-adapter.ts sends the queries of one transaction in order because Prisma loads relations in parallel on a single connection. Login throttling is per process, five attempts per normalized key per minute, at most 500 keys per window and two concurrent password checks. Shared rate limiting, monitoring, idle timeout policy, MFA and recovery require review before external exposure.

Create src/features/<feature>/schemas and server service, policy and data access files when an authorized use case needs them. Use server-only imports on database and privileged server modules. No feature directories, API handlers or persistence wrappers are needed for a static route.

## Proposed code layout
```text
src/
  app/                 # routes, layouts, API handlers; thin
    (auth)/
    (dashboard)/
    dealer/
    api/
  features/
    auth/
    users/
    master-data/
    product-units/
    dealer-intake/
    complaints/
    assignments/
    field-visits/
    rtp/
    plant-receipts/
    repairs/
    spare-parts/
    dispatch/
    attachments/
    audit/
    notifications/
    reports/
  components/ui/
  components/layout/
  lib/server/          # DB, auth, shared security, storage
  lib/shared/          # pure reusable helpers (SLA calculation)
  config/
prisma/                # schema, migrations, safe seeds
tests/                 # integration and e2e
docs/
```
Within a larger feature: components, schemas, hooks (only where needed), server services/policies/repository, types and tests. No client access to server-only code. Prefer feature-local types/helpers until genuinely shared. Use transactions for workflow and assignment plus event writes; use idempotency for intake and notifications.

## Runtime and operational concerns
Local/test DB isolated from production. Store attachments outside public webroot; opaque IDs, access controls, size/type validation and backups. For notification generation use a transactional persistent record/outbox where asynchronous delivery is introduced. Use UTC timestamps and explicit display timezone. Centralize configuration, role checks, SLA evaluation, error handling and structured logging.
