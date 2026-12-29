# Database

`prisma/schema.prisma` is the model and `prisma/migrations` is how it came to be. This file records why, newest first. The first design draft with its candidate tables is in Git history (`git show 2c82d0a:docs/DATABASE.md`).

## Tables today

| Area | Tables | Notes |
|---|---|---|
| People | app_user, membership, auth_session, password_link, sign_in_code | One email and one login ID per person, for ever. One open role per person. Sessions, links and codes are stored only as digests |
| Company | plant, zone, state, setting | A plant with open complaints, employees, customers or dealers cannot be switched off |
| Records | customer, customer_plant, dealer, dealer_token, product_model, product_unit | Codes and serial numbers never change |
| Case | complaint, complaint_status_event, assignment, field_visit, rtp_request, complaint_decision, escalation_event, closure_event | complaint holds the present state and a version. Everything else is history and only grows |
| Return and repair | return_event, repair_event, challan, dispatch_plan, dispatch, delivery | One chain per approved request |
| Around a case | case_note, case_photo, notice, email_delivery, customer_message, complaint_rating, mail_policy | |
| Running the CRM | audit_event, intake_limit, app_error | audit_event cannot be changed or deleted by the CRM |

What the database refuses by itself, whatever the application does: a second role for a person, a shared email, a login ID that is someone's email, more than one administrator, an administrator or developer made or changed by the CRM, a password written by the CRM, a duplicate serial, GRN or challan number, and changes to history.

## 0026_onboarding

One new table, `onboarding`: the first sign-in in the app and the confirmed welcome of each employee. Everyone who had signed in before is marked as welcomed. The runtime may add a row and change these two times.

## 0025_mobile_app

Only new tables. The web application runs with or without them, except the Mobile app card.

| Table | Holds |
|---|---|
| api_receipt | The answer to a command of the app, by person and key. Written with the change |
| push_device | A phone, bound to the session that registered it |
| push_policy | Events approved for push. Starts with ENGINEER_ASSIGNED only |
| push_delivery | One row per notice and phone, with attempts and lease |
| app_release | Builds of the app. The file itself is in private storage |
| app_invite | Digest of a personal installation link |

The runtime may add rows to all six. It may change only the state columns listed in `grants.sql` and may delete nothing.

## Phase 25E

0023_developer_role adds the role DEVELOPER. It stands alone, because PostgreSQL lets a new enum value be used only in a later transaction.

0024_account_security

- one_active_role and app_user_email_key. People with several roles keep the one with open visits, otherwise the newest. A shared email stays with an active plant employee and is removed from the others, the administrator included. Each change is in the activity log (employee.end.*, employee.email.cleared).
- guard_sign_in_name keeps login IDs and emails of different people apart. protect_global_account lets only the table owner change email, login ID or active state of the administrator and developers.
- sign_in_code: 10 minutes, 5 guesses, one use. code_digest is an HMAC with the secret in the browser, so the row alone does not reveal the code.
- app_error: one row per kind of error with a counter. Quoted values, numbers and addresses are removed before saving. Runtime may update count, last_at, message, trace and solved_at.
- Runtime may read the migration names, for the System page.

## Phase 25D

0022_customer_care adds

- customer_message: the outbox for customers and dealers. One row per event, kind and address, written in the transaction of the event. Runtime may insert, and update only status, attempts, next_attempt_at, sent_at and last_error.
- complaint_rating: one per complaint, SELECT and INSERT only.
- Indexes on audit_event by time and by plant and time for the activity log, and on field_visit dates for the calendar.
- The mail policy customer.updates, switched on.

Tracking and rating links are not stored. Each is the complaint number with an HMAC made from DEALER_QR_KEY. Replacing that key ends every link and every dealer QR code.

## Phase 25C

0021_case_tools adds

- password_link: owner, issuer, purpose (invite or reset), token digest, expiry, used_at and voided_at. The runtime role may insert and set voided_at. Only redeem_password_link(link_digest, new_verifier) sets used_at. It runs as the table owner, spends an open link of an active employee and saves the password in one step. The revoke_access trigger then ends every session.
- notice: one row per person, event type and event. Runtime may insert and set read_at.
- case_note and case_photo: append-only, SELECT and INSERT only. case_photo keeps the kind, number, relative file path, size and SHA-256. The picture is a file.

Files are at `<storage>/cases/<year registered>/<complaint number>/<number>-<kind>.jpg`, for example `cases/2026/GF-0123456789ABCDEF/001-fault.jpg`. Storage is CRM_STORAGE_DIR, or private-storage in the project for local work. Back up the folder together with the database: the rows and files belong together. A file that no longer matches its SHA-256 is refused.

scripts/migrate-local.ps1 applies migrations and grants locally. deployment/windows/grants.sql is the single list of runtime rights.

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

Reuse 0006. Unit UUID anchors future service relationships. Registration timestamps and immutable customer, dealer and plant IDs preserve initial links. Names resolve from current masters. Audit records preserve action, actor and time without field snapshots.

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

No schema changes. Adds UPDATE on app_user(display_name,login_key,email) and membership(ended_at,ended_by). No UPDATE on grant role, password hash or original membership actor. New grants are inserted and old grants ended, never overwritten. Session revocations and audit writes commit with the command.

## Phase 11A

No migration. The runtime role needs plant INSERT, UPDATE(code,name,active) and audit_event SELECT. The server projects only relevant history. No deletes, audit edits or DDL. The previous empty-fixture privilege assertion now checks denied plant deletion because insertion is authorized.

## Phase 10B additive migration

Both local targets now have [0002_employee_email_outbox](../prisma/migrations/0002_employee_email_outbox/migration.sql). Existing app_user rows receive nullable email with a normalized format check and no unique constraint. EmailDelivery has restrictive employee and plant references, event uniqueness, partial ready and expired indexes and status and lease checks. No speculative assignment foreign key. See [ownership plan](NOTIFICATIONS.md). The runtime can select and insert delivery records and update only status, attempt, scheduling, lease, sent, error and provider columns. Existing employee insert privileges cover email. No email update rights or delete grants.


## Phase 09B.3 local results

The operator applied 0001_employee_access through the guarded Prisma config to greenfuel_test, then separately to greenfuel_dev after integration passed. Both checks found one successful migration, eight migrator-owned tables, nine primary keys including Prisma history, nine foreign keys, eight checks, seventeen unique indexes including both partial grant indexes, and six enabled application triggers. The restricted runtime grants passed on both targets. Earlier unapplied statements below describe historical reviews. The operational model draft remains unapproved.

The full Prisma draft was validated as a design baseline in A-012. Phase 09 replaces the executable copy only. Confirm scope, DC and workflow questions before operational migrations. PostgreSQL host verification remains pending.

## Phase 09B.2 inspection

Local PostgreSQL 17.12 installed. Aman confirmed SCRAM password encryption and no GreenFuel roles or databases. The [provisioning proposal](LOCAL_POSTGRES.md) keeps NOLOGIN owners, separate migrators and restricted runtime roles. Execute CREATE DATABASE outside transaction blocks and grant privileges only within the matching database. Review ordered host rules before the general localhost entries. No provisioning or migration execution yet. Production inventory is recorded separately in DEPLOYMENT.md.

## Phase 09B migration review

The Prisma 7.10.1 offline empty-to-schema diff matched the generated portion of 0001 including eight tables and nine restrictive FKs. Checked plant and employee references, membership actor history, session owner, configuration editor and nullable audit references. The role and partial indexes enforce one live global grant and one live plant grant per employee/role/plant. The partial indexes and trigger functions require separate PostgreSQL testing.

An empty database has zero administrators until first bootstrap. The [accounts script](../scripts/accounts.mts) locks the same advisory key before counting users under READ COMMITTED, then writes employee, global membership and audit in one transaction. The next contender rechecks after the lock. The new guard restricts global inserts and updates to the membership table owner. Runtime receives no membership UPDATE, DELETE or TRUNCATE. Only the owner may perform an approved succession. Disablement or password changes revoke outstanding sessions. Deferred account and grant checks reject loss of the final active administrator on commit. Verify these behaviors, including atomic audit rollback and runtime privileges, on PostgreSQL before relying on them.

## Phase 09 executable subset — 25 December 2026

The [current schema](../prisma/schema.prisma) and [first migration proposal](../prisma/migrations/0001_employee_access/migration.sql) supersede the local validation copy. The 33-table historical design below remains the future design reference. No operational tables are included in this migration.

| Tables | Current scope |
|---|---|
| plant, zone, state | Independent organization references with unique codes. No assumed geographic hierarchy. |
| app_user | Canonical unique login, name, active flag default false, created timestamp and salted versioned password verifier. |
| membership | Five role codes, nullable plant only for global admin, actor and time history. A missing grantor is reserved for initial global bootstrap. |
| auth_session | User FK, unique digest, creation, expiry and optional revocation, indexed by user/revocation and expiry. |
| setting, audit_event | Non-secret configuration with editor FK and security-event history with optional actor, subject and plant. Anonymous denials omit the actor. Never record submitted passwords or tokens. |

The SQL adds scope and chronology checks, normalized login format, a partial unique index per live plant grant and at most one live global grant. A transaction advisory lock serializes account-state and membership changes. Deferred constraint triggers require an active global administrator after membership changes or account updates/deletes. An empty installation has no administrator until separately authorized bootstrap. End the old grant before inserting a successor in the same transaction. Deny runtime TRUNCATE and DDL. See [PostgreSQL trigger semantics](https://www.postgresql.org/docs/current/sql-createtrigger.html) and [local database instructions](LOCAL_POSTGRES.md). Trigger behavior, grants and concurrency tests remain pending. Preserve custom SQL during future schema diffs.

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
