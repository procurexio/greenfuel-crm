# Database design — PostgreSQL design baseline

## Phase 25B

0020_own_password adds change_own_password(session_digest, current_verifier, new_verifier). It runs as the table owner and changes only the password of the person holding that live session and current verifier. The runtime role receives EXECUTE and still has no UPDATE on password_hash.

0019_decisions adds complaint_decision, an append-only record of serial, repair, revisit and delivery decisions with one row per complaint version. Runtime grants are SELECT and INSERT only. closure_event gains outcome (RESOLVED, CANCELLED, SETTLED) with allowed stages per outcome. challan.qc_id becomes optional for returns without repair. intake_verified allows closing an unverified dealer submission. restrict_intake_links accepts a changed unit only with a matching serial.link decision for that exact version. Existing rows are unchanged.

Sessions must run in UTC. @prisma/adapter-pg 7.10.1 drops the offset when it reads and writes timestamptz, so a server set to Asia/Calcutta returned database-generated times 5 hours 30 minutes ahead and stored application times 5 hours 30 minutes early. connectionOptions now sets TimeZone=UTC on every connection. Rows written earlier on such a server keep their stored values and will display 5 hours 30 minutes earlier. Check this before importing or keeping old local data.

## Phase 25

0018_inspection replaces intake_verified and revises restrict_intake_links. Public unlinked units require verified customers and absent serials outside NEW and are limited to assignment, scheduling, unavailable and follow-up states. Post-inspection linkage checks the recorded observation and plant. No new grants or models.

## Phase 24A

0017_notifications adds complaint references, last attempt timestamps and mail_policy. Historical assignment links are populated where possible. Uniqueness now includes recipient. Runtime grants add policy read/insert, update of enabled and changed_at and delivery last_attempt_at.

## Phase 23

Existing timestamps, snapshots, event history and indexes supply reporting. No migration, grants or backfill. Review plans with representative production-scale volumes before adding indexes.

## Phase 22

0016_escalations adds escalation_event. A unique root per complaint, unique predecessor, trigger and unique complaint/version enforce one ordered chain with no forks. Runtime SELECT and INSERT only. Each entry records actor, time, kind and notes in the complaint version and audit transaction. Current SLA uses registration ranges at one database timestamp. Closed snapshots remain authoritative.

## Phase 21

0015_dealer_intake adds dealer.public_enabled, dealer_token with a unique live digest per dealer enforced by a partial index, and shared fixed-window counters. Public complaints retain a submission fingerprint, optional catalog request and nullable creator and customer. Internal registrations still require both identities. Public NEW history may have no employee actor. Triggers restrict status authorship and customer/unit linkage changes. Reported values remain in original JSON. The unique request UUID supports safe retries of the same submission.

## Phase 20

0014_lifecycle adds one delivery per dispatch and ordered closure_event records unique by complaint and resulting version. Both preserve recorder and timestamp with runtime SELECT and INSERT only. Closure stores review stage, resolution date, elapsed days and SLA band. Reopening keeps older snapshots. The indexed previous_id relation links repeats. Each mutation commits with audit and status history.

## Phase 19

0013_dispatch extends status checks and adds challan, dispatch_plan and dispatch with runtime SELECT and INSERT only. Unique foreign keys connect one approved RTP to one DC, one plan and one shipment. The DC captures the unit, model, plant, immutable recipient details and QC reference. QC links to the repair job and completion. Quantity is always one by construction. Actor and recording time are separate from business dates. The physical release transaction records status, version, audit and shipment together.

## Phase 18

0012_repairs extends complaint status checks. The unique BRC handover reference identifies one job. repair_event stores ordered entries keyed by handover ID and sequence, separate recorder and performer, actual date, recording timestamp and validated details. Positive decimal quantities distinguish wait requests from consumption by event kind. QC event UUIDs reference a unique preceding completion. A trigger enforces handover and same-job completion links. Runtime has SELECT and INSERT only. Versioned complaint updates, status history, repair events and audits commit together.

## Phase 17

Migration 0011_returns adds ReturnEvent with an RTP foreign key, actor, optional employee, version, event details and separate actual and recording times. A partial unique index limits each request to one completed pickup, gate receipt, GRN and handover per kind. External GRN references are globally unique across plants. Runtime access is SELECT and INSERT only. Status, version, history and audit writes share the event transaction. Actual times use the local server timezone with the PostgreSQL clock as the upper bound.

## Phase 16

0010_rtp adds rtp_request. Its UUID is the stable Phase 17 reference. Foreign keys preserve the complaint, recommending visit, requester and reviewer. A unique visit ID and partial unique pending index prevent duplicate submissions. The decision trigger prevents rewrites. Runtime updates are restricted to decision fields. Versioned workflow changes, request writes and audit events commit together.

## Phase 15

0009_field_visits extends complaint and status-event checks. field_visit is an append-only schedule, reschedule and report log linked to the acting assignment. Complaint version orders events across assignments. Each write checks version and active assignment and commits visit, workflow status and audit together. Calendar dates and optional local HH:mm preserve the entered plan. Recording instants use timestamptz. Runtime privileges are SELECT and INSERT only.

## Phase 14

0008_assignments adds restrictive references to complaint and employee IDs, one open row per complaint via a partial unique index, history and engineer queue indexes, and ASSIGNED in both status checks. Serializable writes check complaint version and plant access. A transfer records the previous end and new start at the transaction timestamp. Runtime can read and insert assignments and update only their end time. Additional column grants cover complaint status and delivery address recovery.

## Phase 13

0007_complaints adds complaint, complaint_status_event and an indexed audit reference. A serializable transaction reuses customer and unit commands. Unique request UUIDs prevent duplicate submissions. Unique GF references use 16 random hexadecimal digits. Initial contact, location, billing and issue JSON stays immutable alongside reported model, serial and customer name. Runtime updates cover current details, version, model and identification only. Status events are append-only for runtime. No existing rows require conversion.

## Phase 12C

Reuse 0006. Unit UUID anchors future service relationships. Registration timestamps and immutable customer, dealer and plant IDs preserve initial links. Names resolve from current masters. Audit records preserve action, actor and time without field snapshots. Future dated ownership and complaint snapshot proposals are in [the handoff](PHASE_13_HANDOFF.md).

## 0006_units

ProductUnit uses a UUID and immutable original and canonical serial strings. PostgreSQL C collation, a trim and printable-ASCII check and a unique index enforce case-sensitive identity under concurrency. Restricted references link the active model, registering plant and optional customer and dealer. Indexes cover scope with serial, references and unit audit time. Access to linked personal data is rechecked on read. Runtime SELECT, INSERT and UPDATE(invoice_ref, purchase_date, remarks, updated_at) only. No hard deletion, identity overwrite or customer reassignment. No relationship requiring future complaints to have a verified unit.

## 0005_catalog

Organization-wide product_model extends the design UUID, unique code, name and active flag with optional description and created_at / updated_at (timestamptz milliseconds). Stable normalized codes and nonblank names are checked in PostgreSQL. Name and UUID order supports pagination. Nullable audit_event.product_model_id references the catalog with restrictive deletion and a subject/time index. No plant ownership, seed data or lookup category. App privileges are SELECT, INSERT and UPDATE of name, description, active and updated_at. No code edits, deletes or truncation. Future new units must check active status transactionally while existing references survive retirement.

## Phase 12A.1 compatibility

No migration, role key, grant or data conversion required. Existing active Membership and CustomerPlant rows, Dealer.plantId and AuditEvent.plantId establish boundaries. Scoped activity excludes events without a matching plant. Existing global administrator triggers remain in force. Access changes and audits commit together. No bulk reassignment.

## 0004_contacts

Customer references use a generated C- prefix and 16 uppercase hexadecimal digits. Dealer codes are entered by an administrator and normalized to uppercase. Customer and dealer each use a UUID, unique stable code, name, optional contact and address fields, state reference, active flag and timestamps. Customer kind distinguishes individuals and companies. Nonunique phone and email indexes support duplicate warnings. CustomerPlant retains a row per pair and toggles visibility with activity, with link changes recorded against both customer and plant. Each dealer references one plant. Name and scope indexes support ordering and filtering. AuditEvent gains optional indexed customer and dealer references. Restricted foreign keys preserve history. No deletes or edits to codes, keys or creation times. Runtime needs reads and inserts plus updates only to profile, routing, status and modification time. CustomerPlant updates only active.

## Phase 12A.0 geographic audit

Keep plant, zone and state independent. No operational foreign keys currently reference geographic records. Reuse UUIDs and unique code indexes for stable ordering. Normalize new codes to uppercase and restrict changes to name and active status. Future operational references must restrict deletion and coordinate deactivation with dependent writes before rollout. Historical audit references alone do not block status changes.

Migration 0003_geography_audit adds nullable zone_id and state_id to audit_event, restrictive foreign keys, at most one geographic subject per event and separate subject/time indexes for recent activity. No backfill or changes to 0001 or 0002. Restricted runtime grants on both directories are SELECT, INSERT and UPDATE(name, active) only. Existing audit insertion and reading suffice. No plant mapping, customer visibility, routing or zone authorization follows from this proposal.

## Phase 11B

No schema changes. After approval run scripts/admin-grants.ps1 with -Employees and the matching local stage. Add UPDATE on app_user(display_name,login_key,email) and membership(ended_at,ended_by). No UPDATE on grant role, password hash or original membership actor. New grants are inserted and old grants ended, never overwritten. Session revocations and audit writes commit with the command.

## Phase 11A

No migration. scripts/admin-grants.ps1 targets the two-migration local baseline. The matching runtime role needs plant INSERT, UPDATE(code,name,active) and audit_event SELECT. The server projects only relevant history. No deletes, audit edits or DDL. The previous empty-fixture privilege assertion now checks denied plant deletion because insertion is authorized.

## Phase 10B additive migration

Both local targets now have [0002_employee_email_outbox](../prisma/migrations/0002_employee_email_outbox/migration.sql). Existing app_user rows receive nullable email with a normalized format check and no unique constraint. EmailDelivery has restrictive employee and plant references, event uniqueness, partial ready and expired indexes and status and lease checks. No speculative assignment foreign key. See [ownership plan](NOTIFICATIONS.md). The runtime can select and insert delivery records and update only status, attempt, scheduling, lease, sent, error and provider columns. Existing employee insert privileges cover email. No email update rights or delete grants.

Use scripts/migrate-email.ps1 with the approved stage and Migrate only on the verified 0001 baseline. Verify checks migration history, ownership, indexes and grants and reapplies grants. Do not rerun a partial migration. Stop workers, preserve records and inspect migration history and transactional rollback before a reviewed forward repair. Reverting application code can leave these additive objects intact. No reset or automatic downgrade.

## Phase 09B.3 local results

The operator applied 0001_employee_access through the guarded Prisma config to greenfuel_test, then separately to greenfuel_dev after integration passed. Both checks found one successful migration, eight migrator-owned tables, nine primary keys including Prisma history, nine foreign keys, eight checks, seventeen unique indexes including both partial grant indexes, and six enabled application triggers. The restricted runtime grants passed on both targets. Earlier unapplied statements below describe historical reviews. The operational model draft remains unapproved.

The full [Prisma draft](greenfuel.draft.prisma) was validated as a design baseline in A-012. Phase 09 replaces the executable copy only. Confirm scope, DC and workflow questions before operational migrations. PostgreSQL host verification remains pending.

## Phase 09B.2 inspection

Local PostgreSQL 17.12 installed. Aman confirmed SCRAM password encryption and no GreenFuel roles or databases. The [provisioning proposal](LOCAL_POSTGRES.md) keeps NOLOGIN owners, separate migrators and restricted runtime roles. Execute CREATE DATABASE outside transaction blocks and grant privileges only within the matching database. Review ordered host rules before the general localhost entries. No provisioning or migration execution yet. Production inventory is recorded separately in DEPLOYMENT.md.

## Phase 09B migration review

The Prisma 7.10.1 offline empty-to-schema diff matched the generated portion of 0001 including eight tables and nine restrictive FKs. Checked plant and employee references, membership actor history, session owner, configuration editor and nullable audit references. The role and partial indexes enforce one live global grant and one live plant grant per employee/role/plant. The partial indexes and trigger functions require separate PostgreSQL testing.

An empty database has zero administrators until first bootstrap. The [local bootstrap](../scripts/first-admin.mts) locks the same advisory key before counting users under READ COMMITTED, then writes employee, global membership and audit in one transaction. The next contender rechecks after the lock. The new guard restricts global inserts and updates to the membership table owner. Runtime receives no membership UPDATE, DELETE or TRUNCATE. Only the owner may perform an approved succession. Disablement or password changes revoke outstanding sessions. Deferred account and grant checks reject loss of the final active administrator on commit. Verify these behaviors, including atomic audit rollback and runtime privileges, on PostgreSQL before relying on them.

## Phase 09 executable subset — 25 December 2026

The [current schema](../prisma/schema.prisma) and [first migration proposal](../prisma/migrations/0001_employee_access/migration.sql) supersede the local validation copy. The 33-table [historical design](greenfuel.draft.prisma) below remains the future design reference. No operational tables are included in this migration.

| Tables | Current scope |
|---|---|
| plant, zone, state | Independent organization references with unique codes. No assumed geographic hierarchy. |
| app_user | Canonical unique login, name, active flag default false, created timestamp and salted versioned password verifier. |
| membership | Five role codes, nullable plant only for global admin, actor and time history. A missing grantor is reserved for initial global bootstrap. |
| auth_session | User FK, unique digest, creation, expiry and optional revocation, indexed by user/revocation and expiry. |
| setting, audit_event | Non-secret configuration with editor FK and security-event history with optional actor, subject and plant. Anonymous denials omit the actor. Never record submitted passwords or tokens. |

The SQL adds scope and chronology checks, normalized login format, a partial unique index per live plant grant and at most one live global grant. A transaction advisory lock serializes account-state and membership changes. Deferred constraint triggers require an active global administrator after membership changes or account updates/deletes. An empty installation has no administrator until separately authorized bootstrap. End the old grant before inserting a successor in the same transaction. Deny runtime TRUNCATE and DDL. See [PostgreSQL trigger semantics](https://www.postgresql.org/docs/current/sql-createtrigger.html) and [local database instructions](LOCAL_POSTGRES.md). Trigger behavior, grants and concurrency tests remain pending. Preserve custom SQL during future schema diffs.

## Historical local validation candidate — 25 December 2026

At A-012 the candidate was a validation copy of the unchanged [review draft](greenfuel.draft.prisma). The following proposals do not grant rights or authorize migrations.

| Review area | Proposed treatment pending confirmation |
|---|---|
| Plant and zone scope (O-02) | membership currently grants plant scope only. zone and state describe a complaint. If zones restrict access, require explicit plant-zone mappings and membership restrictions before allowing scoped access. Never infer a grant from an address. |
| Authentication (O-07) | app_user lacks provider links, password credentials, session and recovery records. Choose identity provider, session and revocation rules before adding adapter tables. |
| States (O-03) | Map Approval Pending for returns to RTP_PENDING. WAITING_FOR_APPROVAL lacks a defined non-RTP owner and exit. Resolve this before enabling it. Rejected RTP retains its decision row. A repeat creates a new case. Reopen and cancel have no approved transitions. |
| Movement (O-03) | PICKUP_PENDING describes intent. pickup.moved_at records actual pickup or drop-off only. Do not use future movement times as schedules. If planned windows or rescheduling are required, add a distinct plan/history after confirmation. Require gate checks for either path. |
| Shared masters (O-02/O-06) | customer and product_unit have no plant ownership column. Deny standalone browsing and cross-plant changes without explicit permission. Use scoped case projections and preserve snapshots. Confirm shared update ownership and duplicate handling. |
| Repair and shipment (O-03/O-04) | Multiple jobs are possible. A unique challan_id stops reuse of one DC only. Lock the complaint before its jobs, verify the intended job and latest eligible QC, and reject competing shipments even under different DCs. Confirm whether every job must pass, and define split shipment or repeat-cycle identity before adding a stronger unique key. |
| SQL integrity | The filtered unique indexes for administrator, memberships and assignment and the CHECK rules below are absent from the Prisma model. Validate custom SQL and competing writes separately in an authorized disposable database. Schema validation alone cannot prove these guarantees. |

## Confirm before finalizing the ERD

The following questions trace to [open decisions](DECISIONS.md). See also the [workflow discrepancies](ARCHITECTURE.md).

| ID | Confirmation needed | Schema affected |
|---|---|---|
| O-02 | Can users, dealers or zones belong to multiple plants? Who can see prior records across plants? | Membership and routing tables, complaint ownership and scoped indexes |
| O-05 | Does dealer intake create a complaint immediately? Which fields are mandatory and which contact and address values are frozen at registration? | Intake records, references, required fields, historical snapshots and registration time |
| O-06 | Can registration precede unit verification? Who resolves mismatches, how are serials normalized and how are replacements linked? | Optional unit links, canonical uniqueness, verification and ownership history |
| O-03 | Who records delivery, closes, cancels or reopens? Are non-RTP approvals needed? How many pickup, repair and shipment cycles can occur? | Event types, actor references and relationship cardinalities |
| O-04 | Who issues DCs, what defines number uniqueness and which SAP, GRN and challan fields are required? | External references, document fields and unique constraints |
| O-01 | What starts and stops the clock, which calendar applies and how do holds and reopening affect age? | Timestamp semantics, pause intervals and calendar data |
| O-07 | Which identity source, recovery policy, legacy import and PostgreSQL environment apply? | Account identifiers, session persistence, import keys and migration assumptions |
| O-08 | Which reports, period definitions, attachment limits, retention periods and notification channels apply? | Reporting indexes, document metadata and notification delivery records |

## Reading the model

**Confirmed** means [FR-01 through FR-30 and the NFRs](REQUIREMENTS.md) and D-001 through D-010. A-001 sets the architecture. **Proposed** applies to every table, column, type, default, cardinality, index and implementation rule below. **Open** items O-01 through O-08 and the [ten recommendations](DECISIONS.md) require review. A required column describes the candidate design, not an approved mandatory form field. No Prisma schema or migration exists.

The dictionary expands the earlier conceptual entities. Each relation has an implicit `id uuid PRIMARY KEY`, required, generated by the server. Each arrow denotes a UUID foreign key to the target primary key. All fields are required unless marked `?`. UQ denotes a unique constraint. Optional values default to NULL. Set active flags true when enabled, complaint version to 1 at registration and record times from the server clock. Other values are explicit. Use timestamptz for instants, ISO UTC at boundaries, date for business dates, text for identifiers with leading zeros. Reject blank required text. Define allowed codes with checks after workflow review. Restrict parent deletion and key changes. Deactivate masters and preserve historical references.

Each diagram shows the principal links for that section. Read from parent to child. A circle permits zero, a bar denotes one and a fork permits many. The dictionary includes supporting actor and evidence links omitted for readability. FK columns allow many children unless unique or further constrained below.

### Access and organization

```mermaid
erDiagram
    APP_USER ||--o{ MEMBERSHIP : user_id
    PLANT o|--o{ MEMBERSHIP : plant_id
```

| Relation | Responsibility | Fields in addition to id |
|---|---|---|
| `plant` | Operational owner | `code` text UQ<br>`name` text<br>`active` boolean |
| `zone` | Service region | `code` text UQ<br>`name` text<br>`active` boolean |
| `state` | Geographic state | `code` text UQ<br>`name` text<br>`active` boolean |
| `app_user` | Individual account independent of login provider | `login_key` text UQ<br>`display_name` text<br>`active` boolean |
| `membership` | Time-bounded role grant | `user_id` uuid → app_user<br>`role` text<br>`plant_id` uuid → plant?<br>`granted_by` uuid → app_user?<br>`granted_at` timestamptz<br>`ended_at` timestamptz?<br>`ended_by` uuid → app_user? |
| `setting` | Current non-secret global configuration | `setting_key` text UQ<br>`value` jsonb<br>`changed_by` uuid → app_user<br>`changed_at` timestamptz |

### Dealer routing and master data

```mermaid
erDiagram
    PLANT ||--o{ DEALER : plant_id
    DEALER ||--o{ DEALER_TOKEN : dealer_id
    PRODUCT_MODEL ||--o{ PRODUCT_UNIT : model_id
```

| Relation | Responsibility | Fields in addition to id |
|---|---|---|
| `dealer` | Dealer identity and administrative owner proposed under O-05 | `code` text UQ<br>`name` text<br>`plant_id` uuid → plant<br>`active` boolean |
| `dealer_token` | Revocable QR credential | `dealer_id` uuid → dealer<br>`token_digest` text UQ<br>`issued_by` uuid → app_user<br>`issued_at` timestamptz<br>`expires_at` timestamptz?<br>`revoked_by` uuid → app_user?<br>`revoked_at` timestamptz? |
| `customer` | Current customer record | `name` text<br>`phone` text?<br>`email` text?<br>`address` text?<br>`active` boolean |
| `category` | Complaint classification | `code` text UQ<br>`name` text<br>`active` boolean |
| `product_model` | Catalog model | `code` text UQ<br>`name` text<br>`active` boolean |
| `product_unit` | One physical item across all plants | `model_id` uuid → product_model<br>`serial_display` text<br>`serial_canonical` text UQ |

### Complaints and serial history

```mermaid
erDiagram
    PLANT ||--o{ COMPLAINT : plant_id
    CUSTOMER ||--o{ COMPLAINT : customer_id
    DEALER o|--o{ COMPLAINT : dealer_id
    ZONE o|--o{ COMPLAINT : zone_id
    STATE o|--o{ COMPLAINT : state_id
    CATEGORY o|--o{ COMPLAINT : category_id
    PRODUCT_MODEL o|--o{ COMPLAINT : reported_model_id
    PRODUCT_UNIT o|--o{ COMPLAINT : unit_id
    COMPLAINT o|--o{ COMPLAINT : previous_id
    COMPLAINT ||--o{ STATUS_EVENT : complaint_id
    DEALER o|--o{ STATUS_EVENT : dealer_id
    COMPLAINT ||--o{ SERIAL_REVIEW : complaint_id
    FIELD_VISIT o|--o{ SERIAL_REVIEW : visit_id
    PLANT_RECEIPT o|--o{ SERIAL_REVIEW : receipt_id
    PRODUCT_UNIT o|--o{ SERIAL_REVIEW : prior_unit_id
    PRODUCT_UNIT o|--o{ SERIAL_REVIEW : verified_unit_id
```

| Relation | Responsibility | Fields in addition to id |
|---|---|---|
| `complaint` | Current case and original registration snapshot | `reference` text UQ<br>`plant_id` uuid → plant<br>`customer_id` uuid → customer<br>`dealer_id` uuid → dealer?<br>`dealer_code_snapshot` text?<br>`zone_id` uuid → zone?<br>`state_id` uuid → state?<br>`category_id` uuid → category?<br>`reported_model_id` uuid → product_model?<br>`reported_sn` text?<br>`unit_id` uuid → product_unit?<br>`previous_id` uuid → complaint?<br>`customer_name` text<br>`phone` text?<br>`email` text?<br>`address` text?<br>`source` text<br>`issue` text<br>`sap_invoice_ref` text?<br>`complaint_date` date<br>`registered_at` timestamptz<br>`registered_by` uuid → app_user?<br>`status` text<br>`closed_at` timestamptz?<br>`version` integer |
| `status_event` | Append-only lifecycle transition | `complaint_id` uuid → complaint<br>`version` integer<br>`from_status` text?<br>`to_status` text<br>`actor_id` uuid → app_user?<br>`dealer_id` uuid → dealer?<br>`occurred_at` timestamptz<br>`remarks` text? |
| `serial_review` | Verification or correction history | `complaint_id` uuid → complaint<br>`visit_id` uuid → field_visit?<br>`receipt_id` uuid → plant_receipt?<br>`prior_unit_id` uuid → product_unit?<br>`verified_unit_id` uuid → product_unit?<br>`outcome` text<br>`reason` text<br>`reviewed_by` uuid → app_user<br>`reviewed_at` timestamptz |

### Field work and return authorization

```mermaid
erDiagram
    COMPLAINT ||--o{ ASSIGNMENT : complaint_id
    ASSIGNMENT ||--o{ FIELD_VISIT : assignment_id
    FIELD_VISIT ||--o{ RTP_REQUEST : visit_id
```

| Relation | Responsibility | Fields in addition to id |
|---|---|---|
| `assignment` | One engineer tenure | `complaint_id` uuid → complaint<br>`engineer_id` uuid → app_user<br>`assigned_by` uuid → app_user<br>`assigned_at` timestamptz<br>`ended_at` timestamptz?<br>`reason` text? |
| `field_visit` | One scheduled or attempted visit | `assignment_id` uuid → assignment<br>`planned_at` timestamptz<br>`actual_at` timestamptz?<br>`outcome` text?<br>`inspected` boolean?<br>`observed_sn` text?<br>`findings` text?<br>`remarks` text?<br>`repair_notes` text?<br>`parts_remarks` text? |
| `rtp_request` | Engineer request and one Plant Admin decision | `visit_id` uuid → field_visit<br>`requested_by` uuid → app_user<br>`requested_at` timestamptz<br>`reason` text<br>`decision` text?<br>`decided_by` uuid → app_user?<br>`decided_at` timestamptz?<br>`decision_notes` text? |

### Movement and repairs

```mermaid
erDiagram
    RTP_REQUEST ||--o{ PICKUP : request_id
    PICKUP ||--o| PLANT_RECEIPT : pickup_id
    PLANT_RECEIPT ||--o| HANDOVER : receipt_id
    HANDOVER ||--o{ REPAIR_JOB : handover_id
    REPAIR_JOB ||--o{ REPAIR_EVENT : job_id
    REPAIR_JOB ||--o{ REPAIR_PART : job_id
    SPARE_PART ||--o{ REPAIR_PART : part_id
    REPAIR_EVENT ||--o| QUALITY_CHECK : completion_id
```

| Relation | Responsibility | Fields in addition to id |
|---|---|---|
| `pickup` | Pickup or direct drop-off movement | `request_id` uuid → rtp_request<br>`mode` text<br>`condition` text<br>`collection_details` text<br>`movement_notes` text<br>`challan_ref` text?<br>`moved_at` timestamptz<br>`recorded_by` uuid → app_user |
| `plant_receipt` | Gate verification for either arrival mode | `pickup_id` uuid → pickup UQ<br>`received_at` timestamptz<br>`verified_by` uuid → app_user<br>`observed_sn` text<br>`condition` text<br>`reason` text<br>`grn_ref` text |
| `handover` | Separate release to repair centre | `receipt_id` uuid → plant_receipt UQ<br>`handed_at` timestamptz<br>`handed_by` uuid → app_user<br>`details` text |
| `repair_job` | BRC repair and technician allocation | `handover_id` uuid → handover<br>`technician_id` uuid → app_user<br>`assigned_by` uuid → app_user<br>`assigned_at` timestamptz<br>`diagnosis` text?<br>`faults` text?<br>`status` text<br>`changes_made` text?<br>`completed_at` timestamptz? |
| `repair_event` | Progress and rework timeline | `job_id` uuid → repair_job<br>`sequence_no` integer<br>`status` text<br>`notes` text<br>`recorded_by` uuid → app_user<br>`occurred_at` timestamptz |
| `spare_part` | BRC part catalog | `code` text UQ<br>`name` text<br>`description` text?<br>`unit_of_measure` text<br>`active` boolean |
| `repair_part` | Formal part usage or requirement | `job_id` uuid → repair_job<br>`part_id` uuid → spare_part<br>`action` text<br>`quantity` numeric<br>`remarks` text?<br>`recorded_by` uuid → app_user<br>`recorded_at` timestamptz |
| `quality_check` | One QC attempt against completed work | `completion_id` uuid → repair_event UQ<br>`result` text<br>`remarks` text?<br>`checked_by` uuid → app_user<br>`checked_at` timestamptz |

### Dispatch and delivery

```mermaid
erDiagram
    REPAIR_JOB ||--o{ CHALLAN : job_id
    CHALLAN ||--o| DISPATCH : challan_id
    QUALITY_CHECK ||--o{ DISPATCH : qc_id
    DISPATCH ||--o| DELIVERY : dispatch_id
```

| Relation | Responsibility | Fields in addition to id |
|---|---|---|
| `challan` | Externally issued DC under proposed O-04 policy | `job_id` uuid → repair_job<br>`dc_number` text<br>`dc_date` date<br>`details` text<br>`recorded_by` uuid → app_user<br>`recorded_at` timestamptz |
| `dispatch` | Shipment against eligible QC and DC | `challan_id` uuid → challan UQ<br>`qc_id` uuid → quality_check<br>`courier` text<br>`tracking_ref` text<br>`dispatched_at` timestamptz<br>`remarks` text?<br>`dispatched_by` uuid → app_user |
| `delivery` | Delivery confirmation separate from closure | `dispatch_id` uuid → dispatch UQ<br>`delivered_at` timestamptz<br>`acknowledgement` text?<br>`remarks` text?<br>`recorded_by` uuid → app_user<br>`recorded_at` timestamptz |

### Evidence and operational controls

```mermaid
erDiagram
    COMPLAINT ||--o{ ATTACHMENT : complaint_id
    FIELD_VISIT o|--o{ ATTACHMENT : visit_id
    RTP_REQUEST o|--o{ ATTACHMENT : request_id
    PICKUP o|--o{ ATTACHMENT : pickup_id
    PLANT_RECEIPT o|--o{ ATTACHMENT : receipt_id
    REPAIR_JOB o|--o{ ATTACHMENT : job_id
    QUALITY_CHECK o|--o{ ATTACHMENT : qc_id
    CHALLAN o|--o{ ATTACHMENT : challan_id
    DISPATCH o|--o{ ATTACHMENT : dispatch_id
    DELIVERY o|--o{ ATTACHMENT : delivery_id
    DEALER o|--o{ ATTACHMENT : dealer_id
    ASSIGNMENT ||--o| NOTIFICATION : assignment_id
    DEALER o|--o{ AUDIT_EVENT : dealer_id
    COMPLAINT o|--o{ AUDIT_EVENT : complaint_id
    PLANT o|--o{ AUDIT_EVENT : plant_id
    COMPLAINT ||--o{ COMMAND_RECEIPT : complaint_id
```

| Relation | Responsibility | Fields in addition to id |
|---|---|---|
| `attachment` | Private object metadata for a case or one related event | `complaint_id` uuid → complaint<br>`visit_id` uuid → field_visit?<br>`request_id` uuid → rtp_request?<br>`pickup_id` uuid → pickup?<br>`receipt_id` uuid → plant_receipt?<br>`job_id` uuid → repair_job?<br>`qc_id` uuid → quality_check?<br>`challan_id` uuid → challan?<br>`dispatch_id` uuid → dispatch?<br>`delivery_id` uuid → delivery?<br>`purpose` text<br>`storage_key` text UQ<br>`media_type` text<br>`byte_size` bigint<br>`scan_state` text<br>`uploaded_by` uuid → app_user?<br>`dealer_id` uuid → dealer?<br>`uploaded_at` timestamptz |
| `notification` | One durable notice per assignment | `assignment_id` uuid → assignment UQ<br>`created_at` timestamptz<br>`read_at` timestamptz? |
| `audit_event` | Append-only access and change log | `actor_id` uuid → app_user?<br>`dealer_id` uuid → dealer?<br>`actor_kind` text<br>`action` text<br>`target_type` text<br>`target_id` uuid?<br>`complaint_id` uuid → complaint?<br>`plant_id` uuid → plant?<br>`request_id` uuid<br>`safe_summary` text<br>`occurred_at` timestamptz |
| `command_receipt` | Successful retry key and result | `operation` text<br>`scope_digest` text<br>`key_digest` text<br>`payload_digest` text<br>`complaint_id` uuid → complaint<br>`result_type` text<br>`result_id` uuid<br>`recorded_at` timestamptz |

## Constraints, access and business transactions

### Identity and scope · FR-02–06, FR-27, FR-30

- Use fixed role codes from [PERMISSIONS.md](PERMISSIONS.md) and server policy functions. A membership has a null plant exactly for APPLICATION_ADMIN. PLANT_ADMIN, FIELD_ENGINEER, PLANT_TEAM and BRC require a plant. Dealer submission has no staff role. Only controlled initial provisioning may lack a grantor. End time and ending actor must occur together, after the grant.
- Proposed partial unique indexes on membership(role) for a live APPLICATION_ADMIN and (user_id, plant_id, role) for live plant grants, where live means ended_at IS NULL. The first guarantees at most one. Serialize administrator transfer and deactivation, end the old grant and create the new one atomically, and refuse to leave zero active administrators after bootstrap. Audit recovery and all permission changes. Global reporting, settings, access administration and audit reads confer no complaint mutation rights.
- Resolve active user and live grants on every request. Plant Admin commands require membership for complaint.plant_id. Engineers write only through their own current assignment in that plant. Plant Team and BRC require matching plant and eligible workflow stage. Follow child FKs to the owning complaint even when the route supplies only a child ID. Reject mismatched route parents. Restrict lists, counts, downloads and exports before pagination or aggregation. Recheck historical access separately, deny unapproved cross-plant history and mask unrelated customer data. A notice never grants access.
- Scope customer and product reads through permitted complaints or explicit master permissions. Enforce allowed setting keys and value shapes in server schemas. O-07 determines login normalization, provider accounts, sessions, credentials and recovery tables. No password or token material belongs in settings or audit.

### Intake and identity · FR-07–10, FR-26–28

- Proposed sources CALL, WHATSAPP, EMAIL, DEALER_CODE and DEALER_QR. Manual entry requires a scoped Plant Admin, with dealer optional. Public entry requires an active dealer and null staff creator. Verify code or unexpired, unrevoked token and active routing plant server-side. Store token digest only, pair revocation time and actor. Reject ambiguous routing pending O-05. Rate limit, return only an opaque reference on success and never expose an existing record lookup.
- Create or associate the customer under scoped rules, preserve submitted contact, address, dealer code, reported model and serial snapshots, allocate a unique reference, set NEW, append initial status and audit in one transaction. The initial event alone has no prior status. A status event identifies one staff or dealer actor. Customer matching and required fields await samples. A staged intake policy would require a separate submission record before complaint creation.
- Preserve raw serials exactly. Apply one approved normalization routine to canonical identities across plants. Preserve punctuation, case and zeros until equivalence rules are confirmed. Never synthesize serials or merge on similarity. A unique conflict triggers review of the existing unit. A reported model may differ from the verified unit model. Defer ownership history until O-06.
- Proposed serial_review outcomes PENDING, VERIFIED and CORRECTED. Record at most one source visit or receipt belonging to the case, or neither for registration. A pending discrepancy cannot establish identity. Require a verified unit for resolution. Under lock record prior link, evidence source, reviewer and reason, then update the case link atomically. Preserve all observations. Block ambiguous history joins. Validate affected repeat links before any correction.
- A repeat must reference an existing earlier case with the same verified unit, a new reference and new registration time. Reject self-links and cycles. Keep predecessor links immutable and scope predecessor reads independently. Reopen is a separate unresolved command, never the repeat path.

### Field and plant operations · FR-11–22

- Enforce one open assignment via unique (complaint_id) WHERE ended_at IS NULL. Validate active scoped engineer, end old tenure at or after its start, require transfer reason, insert new tenure and one notice addressed to that engineer. Do not move old visits. Recheck current assignment on visit submission. Rescheduling after transfer must preserve the original attempt.
- A scheduled visit has no outcome until attempted. Pair actual time and outcome. Record a new row for each attempt. Customer unavailable requires remarks, keeps the case open and permits missing inspection fields. Require observed SN and findings when inspected. Site resolution requires repair remarks. Engineer parts remarks have no repair_part effect. Further visit, hold and waiting for approval remain distinct outcomes pending final state mapping.
- Require the assigned engineer and matching visit for RTP. A pending request has all decision fields null. Decide once with APPROVED or REJECTED, scoped Plant Admin actor distinct from requester, time at or after request and remarks. Reject stale decisions. Rejection retains the record and blocks movement under that request.
- Plant Team records PICKUP or DROP_OFF only after approval. Both require receipt verification, reason, condition, serial, GRN and linked evidence before handover. Enforce movement ≤ receipt ≤ handover. One receipt per movement and one handover per receipt are proposed. Multiple movements and jobs are representable pending cycle rules.
- BRC assigns a technician after handover. Technician as staff account is provisional. Append repair_event for each progress change, including completion and rework. Update job summary in the same transaction. Formal BRC part actions REQUIRED, ADDED or REPLACED need a positive finite quantity in catalog units. No inventory balance or stock posting.
- Each QC references a completion event for that job. FAIL requires remarks and returns the job to repair, clearing current completion time while retaining history. Require a new completion and PASS before dispatch. Never accept an earlier pass after later work or failure.

### Shipping and timing · FR-23–25, FR-29

- Keep SAP invoice references external. Validate DC fields separately from inbound challan and GRN. BRC dispatch locks the job, verifies latest completion and passing check belong to the same job as the DC, and records shipment, status and audit together. Guard against concurrent duplicate shipments even with different retry keys. The proposed one shipment per DC and one delivery per shipment need review for split shipments or redelivery. No global uniqueness assumption on DC or GRN numbers.
- Require delivery time at or after shipment and acknowledgement or linked proof. Delivery never implicitly closes a case. Site resolution can bypass plant and shipping. Closure requires an authorized transition and sets closed_at ≥ registered_at. Preserve each closure in history. Do not enable cancellation, reopen or warranty/replacement transitions without policy.
- **Confirmed bands** for whole days are 0–2 GREEN, 3–5 YELLOW, 6–7 RED and 8+ CRITICAL_RED. **Proposed A-005** calculates floor of elapsed seconds from registration to closure or a shared report cutoff divided by 86,400. Reject negative intervals. Use the same cutoff and evaluator for UI, dashboards and Excel. Reassignment has no effect under this proposal. Never persist a changing color.
- Derive stage durations from ordered status events. Business days would require timezone, work calendar and holiday exceptions. Pauses would need approved start/end events and non-overlapping intervals. Reopening requires a rule for closed intervals. Version SLA policy if rules change and historical reproducibility is required.

### Evidence, audit and concurrency · NFR-01–05

- Each attachment belongs to a complaint and optionally one listed child. Check at most one child FK and exactly one uploader identity. Validate parentage and actor scope in the transaction. For dealer evidence permit only approved intake uploads tied to that submission, never subsequent file reads. Confirm public uploads before enabling. Require positive bytes, validated content type, opaque private key and scan state. Quarantine pending objects, allow only clean authorized downloads and reconcile abandoned files after failures. Back up and restore files with their metadata.
- Restrict audit writes to append operations. Actor kind STAFF or DEALER requires the corresponding identity alone. SYSTEM or ANONYMOUS carries neither. Capture permission changes, sensitive reads, exports, downloads, denied access and operational changes. Log failures separately after rollback. Use request correlation and redacted summaries without credentials, raw payloads or unnecessary customer details. Generic audit targets and retry results are descriptive identifiers, not FKs. Validate allowed type and ID pairs in services. Never authorize from them.
- For intake, assignment and dispatch retries use unique (operation, scope_digest, key_digest) on command_receipt. Bind scope to authenticated actor or validated dealer submission context. Match payload digest, reject changed payloads and recheck authorization before returning a previous result. Persist only successful receipts in the business transaction. Resolve concurrent duplicates by rolling back the losing transaction and reading the committed result. Retention awaits O-08.
- Lock the affected complaint before related operational rows in a consistent order. Check expected version, current grants, assignment and transition inside the transaction. Increment version on every case mutation. Add one status_event per state change with unique (complaint_id, version), prior status equal to current status and new status matching the updated row. Version gaps are valid for edits without transitions. Roll back all operational writes on errors. Retry transient conflicts only for safe idempotent commands. Keep file and external network operations outside database transactions.
- Use database keys, checks and unique indexes for local invariants. Enforce cross-table eligibility such as QC freshness, same-case evidence and active membership in locked service transactions. Review concurrent access revocation and use the same locking protocol for competing writers. No destructive cascades or automatic resets.

## Additional index candidates

PK and UQ already imply uniqueness indexes. Below, columns are in proposed leading order. Add FK lookup indexes for frequent joins where an existing leading key does not cover them. Measure with synthetic representative data before retaining extras.

| Relation | Index columns and purpose |
|---|---|
| membership, dealer, dealer_token | membership(plant_id, role, user_id) for live rosters, dealer(plant_id, active), dealer_token(dealer_id) for revocation |
| complaint | (plant_id, status, registered_at, id) queue, (plant_id, registered_at, id) period reports, (unit_id, registered_at) history, (previous_id) repeats, (customer_id) scoped lookup |
| assignment, field_visit | assignment(engineer_id, assigned_at) for queues and notices, assignment(complaint_id, assigned_at) history, field_visit(assignment_id, planned_at) |
| serial_review, rtp_request, pickup | serial_review(complaint_id, reviewed_at), rtp_request(visit_id, requested_at), pickup(request_id, moved_at) |
| repair_job, repair_event, repair_part | repair_job(handover_id), repair_event(job_id, sequence_no) unique, repair_part(job_id, part_id) |
| challan, dispatch | challan(job_id), challan(dc_number), dispatch(qc_id), dispatch(dispatched_at) |
| attachment, notification | attachment(complaint_id, uploaded_at), notification via assignment(engineer_id, assigned_at) and unique assignment_id |
| audit_event | (target_type, target_id, occurred_at), (plant_id, occurred_at), (actor_id, occurred_at) |

## Refinement and Prisma review

The [draft schema](greenfuel.draft.prisma) covers the accepted 33-table baseline. The ten recommendations in [DECISIONS.md](DECISIONS.md) remain provisional. Use the draft for review only. No generator, client, connection URL, migration or authentication adapter is configured. Syntax follows the [Prisma 7 configuration convention](https://www.prisma.io/docs/orm/reference/prisma-config-reference) for design purposes. Recheck the selected version before setup.

### Naming and normalization

Use singular PascalCase models, camelCase fields and singular snake_case PostgreSQL names via mapping. Enum codes use UPPER_SNAKE_CASE. The draft defines exact candidate lists for Role, ComplaintSource, ComplaintStatus, ReviewOutcome, VisitOutcome, RtpDecision, MovementMode, RepairStatus, PartAction, QcResult, ScanState and ActorKind. Dictionary text fields for those codes represent enum labels. Audit actions, settings and evidence purposes stay extensible with server allowlists. Use millisecond timestamptz precision and decimal(18,4) for proposed part quantities, subject to unit confirmation. UUID defaults are Prisma-generated. Active flags require an explicit value.

| Relations reviewed | Normalization and retained history |
|---|---|
| plant, zone, state, app_user, membership, setting | Independent reference rows avoid an assumed regional hierarchy. Grant history owns roles. Identity is separate from access and configuration. |
| dealer, dealer_token, customer, category, product_model, product_unit | Keep token rotation separate. The unit owns the globally unique identity. No customer ownership inferred from the latest complaint. |
| complaint, status_event, serial_review | Contact and serial snapshots preserve reported facts. Current status, closure time and verified link are intentional projections. Reconcile against ordered transitions and review history. |
| assignment, field_visit, rtp_request, notification | Resolve complaint and engineer through immutable assignment. Notification no longer duplicates the recipient. Keep requester as evidence of the actual actor and check against the visit assignment. |
| pickup, plant_receipt, handover | Separate physical events with different timestamps, evidence and actors. Derive case and plant through the authorized return chain. |
| repair_job, repair_event, spare_part, repair_part, quality_check | Maintain current job summary alongside ordered progress. Part lines retain action and quantity independently of catalog labels. QC identifies one specific completion. |
| challan, dispatch, delivery | DC and QC both reach the repair job. Require equality before shipment. Store delivery evidence separately from case closure. |
| attachment, audit_event, command_receipt | Keep case scope on evidence and retry records for authorization. Audit scope is historical. Derive other ownership through FKs and reject contradictory links. |

### Authentication and access review

The draft assumes one stable login key per individual. Do not equate a mutable email with an immutable provider identity. O-07 must select local credentials or federated identity, session strategy, account linking, revocation, MFA and recovery. For federation evaluate a unique issuer and subject pair linked to app_user. For local login require a separate protected password hash and expiring single-use recovery records. For persisted sessions define user FK, expiry, revocation and provider-compatible token handling. Review adapter-required user, account, session and verification fields before selecting Auth.js. No login capability is implied by app_user alone.

Serialize changes to the administrator grant using one transaction-scoped lock shared by bootstrap, transfer and deactivation. Do not rely on locking an absent membership row. Check active account plus live grant after acquiring locks. Block self-escalation and prevent a globally scoped read from satisfying a plant write. Plant Admin membership management remains conditional. Scope list and detail queries identically. Recheck current assignment on writes and derive notification ownership from immutable assignment.engineer_id even after transfer. A former engineer may never edit via an old visit ID.

### PostgreSQL migration review

The following requirements are outside this draft's declarative schema. Review custom SQL in a future migration. No SQL has been executed. Check [Prisma index support](https://www.prisma.io/docs/orm/prisma-schema/data-model/indexes) before deciding whether predicates can instead be expressed in the pinned version.

| Mechanism | Proposed enforcement |
|---|---|
| Partial unique indexes | membership(role) WHERE ended_at IS NULL AND role = 'APPLICATION_ADMIN', membership(user_id, plant_id, role) WHERE ended_at IS NULL AND plant_id IS NOT NULL, assignment(complaint_id) WHERE ended_at IS NULL. |
| Filtered lookup | membership(plant_id, role, user_id) WHERE ended_at IS NULL. The draft uses a general engineer assignment index for both open and historical notices. Benchmark before adding more. |
| Row CHECK constraints | Global role iff plant is null, paired ending/revocation fields, chronological tenure/token/decision/read times, positive versions and sequence numbers, previous_id distinct from id, closed status iff closed_at present, closure after or at registration. |
| Row CHECK constraints | Pair visit time, outcome and inspection flag. Require findings and nonblank serial for inspection. Require unavailable remarks. Validate pending versus decided RTP fields and distinct approver. Require finite positive part quantity and positive attachment size. |
| Row CHECK constraints | Exactly one status or upload actor, audit identity consistent with actor kind, at most one optional attachment target or serial review source using num_nonnulls. Reject blank canonical identifiers. Use explicit null tests so UNKNOWN cannot satisfy required combinations. |
| Permissions | Restrict UPDATE and DELETE on append-only status, audit, serial review, repair event and QC history for the runtime role. Restrict operational deletion. Review privileges separately from schema ownership. |

All draft FKs restrict update and deletion. Keep chronological history append-only, correcting through reviewed events. Plain unique keys, ordinary indexes and required FKs are in the draft. Checks across rows require transactional services, not row CHECK expressions.

### Race conditions and acceptance criteria

1. Authenticate and scope the request before resolving retry results. Uniqueness on operation, scope and key prevents duplicate successful commands. A different payload under a reused key is a conflict. A second valid submission with a different key is not automatically the same incident.
2. Lock account and grant records consistently, then affected complaint IDs in stable order, then assignment, request or job as applicable. Recheck live authority and expected version. Coordinate unit corrections and repeat creation under the same locks. A losing writer must reload before retrying.
3. Allocate repair_event.sequence_no under the job lock. Enforce unique (job_id, sequence_no). QC must reference the latest REPAIR_COMPLETED event for that attempt. A pass can append QC_PASSED. Dispatch requires no intervening rework or newer completion, matching DC job and unshipped eligible state. The same complaint lock serializes different shipment keys. Split shipment rules remain open.
4. Validate form samples, enum transitions and actor permissions before final approval. RTP rejection may lead to further review. Reopening and cancellation have no authorized path in this draft. Validate a repeat independently of reopening.
5. After toolchain authorization, run the pinned local Prisma CLI's `prisma format --check --schema docs/greenfuel.draft.prisma` and `prisma validate --schema docs/greenfuel.draft.prisma` with isolated configuration. Review mapped names, generated FK/index lengths, native types, enum mappings, optional one-to-one links and self-relations. Reconcile the dictionary before generating a client.
6. Only after separate migration authorization, inspect generated SQL and custom checks, test fresh creation and upgrades in disposable PostgreSQL, and verify drift, negative inserts, concurrent transfers, duplicate dispatch, revocation, transaction rollback and least-privilege access. Never use production data for these checks.

## Remaining approval criteria

Validate the ten recommendations and remaining O-items against sample forms. Confirm every optional field, role and cycle count. Map PostgreSQL-specific constraints to reviewed migration steps only after compatibility review. Use [T-01 through T-23](TESTING.md) plus duplicate dealer retries, concurrent last-admin removal, stale QC after rework, cross-case attachment substitution, failed audit writes and paired database/file restoration as acceptance cases. These checks are planned.
