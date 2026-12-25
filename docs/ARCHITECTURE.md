# System architecture — proposal

Status: design, not implemented. Finalize technology versions and Windows Server constraints before initialization.

## Recommended stack
- Next.js App Router + TypeScript strict, React; Tailwind CSS and reusable accessible components.
- PostgreSQL + Prisma ORM, versioned migrations; Zod validation. Check server's existing DB and compatible runtime versions before final choice.
- Auth/session library selected after deployment and auth review (Auth.js candidate); server-side policy service, secure cookies and account management.
- ExcelJS or compatible export library; Recharts or equivalent for dashboard; choose only what is needed.
- Vitest for units/integration, Playwright for end-to-end, ESLint/formatter/type checking; one package manager with lockfile.
- HTTPS reverse proxy through existing Windows Server infrastructure (IIS candidate), Node process supervised by authorized service configuration; private database and file storage.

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

A modular monolith is recommended, not microservices. Next.js UI and API/server actions call shared server services; server components may call services directly rather than round-tripping through internal HTTP. All entry points use the same authorization and validation. The public dealer form must stay isolated from internal session routes and data queries.

## Design review — 25 December 2026

Recommendation for Aman to review under A-001. Keep one deployable application with feature boundaries. Assignment, complaint state, history and notifications share a consistency boundary. One relational transaction can protect these writes. The trade-off is a shared release and resource budget. Size exports, uploads and concurrent requests against the Windows host before committing to capacity.

| Boundary | Responsibility |
|---|---|
| Browser and presentation | Render authorized fields, mobile forms and accessible status labels. Keep database clients and secrets on the server. |
| Pages, actions and route handlers | Adapt requests and responses. Use separate schemas for public and staff inputs. Return only a reference on successful dealer submission. |
| Identity and policies | Derive the active staff identity on the server. Enforce action, plant, assignment and field scope on every service call, including reads, files and exports. Allow dealers only the submission capability. |
| Feature services | Own business commands, state transitions, retry handling and transaction boundaries. Share the SLA evaluator across dashboards and exports. |
| Data access | Apply scoped queries, explicit projections, foreign keys, uniqueness and version checks. Pass the same transaction through participating writes. |
| Infrastructure | Supervise the Node process behind HTTPS, protect private files, monitor failures and restore database and files together. Plan cleanup for failed uploads because database rollback cannot undo file writes. |

For example, reassignment checks Plant Admin scope and target engineer eligibility, verifies the current complaint version, ends the previous assignment, creates the next one and records history, audit and a unique notification for that assignment in one transaction. Roll back on conflict. A former engineer submitting an old visit form must fail the current assignment check at write time. Verify with T-06, T-17 and T-20.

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

### Stack approval dependencies

Review [deployment discovery](DEPLOYMENT.md) with the server owner under O-07. Confirm permitted Node hosting, proxy, database, identity provider, recovery, private storage, backups, staging and expected load. Verify compatible supported versions against official documentation before setup. Keep authentication, chart and export library choices provisional. Confirm attachment retention, report size and notification channels under O-08 before sizing storage and background work.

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
    complaints/
    assignments/
    field-visits/
    rtp/
    plant-receipts/
    repairs/
    spare-parts/
    dispatch/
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
