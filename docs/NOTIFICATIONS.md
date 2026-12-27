# Email notifications

## Phase 22

Overdue, critical and reminder events remain disabled. Before enabling, approve eligible current engineers, scoped Plant Admins or designated recipients, timing and replay rules. A supervised worker must recheck open status and scope, persist one event per complaint and threshold or approved reminder slot, and reuse its UUID for deduplicated outbox recipients and existing Nodemailer retries. No default IT copies or sends from page loads.

## Phase 16

Proposed routes are disabled in rtpMailPolicy. No RTP rows enter email_delivery. After separate approval, resolve authorized plant reviewers for submission and the current engineer for decisions. Enqueue inside changeRtp using its transaction and request UUID. Extend the existing event allowlist, recipient-specific deduplication, claim and eligibility checks before enabling. Retain bounded retries and the existing Nodemailer worker.

## Phase 14

Each committed assignment queues one ENGINEER_ASSIGNED event keyed by assignment UUID. Before delivery the existing worker checks the current assignment, plant, active engineer membership and email snapshot. Superseded events are skipped. The authenticated detail link uses APP_URL. Mail includes city/state, serial suffix and a brief issue with common phone and email patterns masked. Keep personal data out of free text. An already submitted SMTP message cannot be recalled.

Missing email creates a SKIPPED record. After authorized profile correction, a Plant Admin can explicitly retry a current FAILED or SKIPPED delivery from complaint details. Recovery audits the action and refreshes the same row’s address and retry budget. Worker scheduling and live delivery remain disabled for this phase.

## Phase 12A.1 recipient boundary

Only assignment mail to the assigned engineer is confirmed. Check current assignment, active membership, plant and email before delivery. Proposed RTP and operational escalation recipients are scoped Plant Admins. IT security or infrastructure alerts require approval. No routine IT copies or new triggers.

## Phase 11B update

The employee editor now validates and saves contact addresses. Address edits produce an employee.email.changed audit marker without recording either address. An engineer without a usable email has a warning and cannot receive assignment mail. An email field does not subscribe other roles. Sending onboarding and profile-change mail remains disabled. Confirm recipient rules before enabling assignment processing. Earlier planning notes below describe Phase 10B.

## Scope and recipients

Email is confirmed for internal employee workflows. Only FR-11 has an approved event. Each assignment, including a reassignment with a new ID, belongs to the assigned active Field Engineer for that plant. No other role automatically receives a copy. Approval, escalation, repair, dispatch, closure and administrator alerts need business decisions. Dealer and customer email is outside this scope.

All five roles use the same optional app_user.email column. The employee schema validates, trims and lowercases a single address and the existing administrator-controlled provisioning command persists it. No login ID inference or administrator backfill. Existing rows remain null. Proposed defaults allow shared mailboxes and preserve assignment when mail is unavailable. Confirm uniqueness, mandatory roles, verification, change authority and retention before employee administration. Add an email input to that module, enforce approved requirements on the server, audit changes without logging addresses, and recheck address ownership. No self-service update or runtime email UPDATE grant exists.

## Server boundary

The authorized service calls enqueueAssignment with the persisted event inside the assignment transaction. Earlier synthetic event IDs predate assignments, so a foreign key requires reconciliation.

The outbox records the employee and plant, address snapshot for the current delivery cycle, attempt counter, next eligible time, lease and delivery result. Missing email, inactive plants, inactive users or missing membership produce SKIPPED. Recheck eligibility and address immediately before delivery. Disabling the worker leaves pending work queued. Review backlog before enabling. SMTP runs after commit and cannot roll back the assignment. A DB failure while inserting the outbox aborts the whole transaction.

The supervised command processes at most 25 items per invocation using UPDATE with FOR UPDATE SKIP LOCKED. PostgreSQL time governs a five-minute lease. Completion compares the lease UUID. Expired work is reclaimable. Each claim consumes an attempt including interrupted work. Five attempts maximum, with 1, 2, 4 and 8 minute delays for temporary failures. Keep clocks synchronized. SMTP 5xx is terminal. Only controlled error codes are persisted. SENT means SMTP accepted the message. Message-ID is stable per delivery. A crash after acceptance but before saving success or a send exceeding the lease can duplicate mail. Exactly-once delivery is unavailable. Do not automatically replay FAILED or SKIPPED events.

## Local operator procedure

1. Use an editor to append only the mail block from .env.example to ignored .env.local. Preserve the development database settings. Keep EMAIL_NOTIFICATIONS_ENABLED=false and EMAIL_TEST_RECIPIENT blank initially. Use the approved Gmail login in SMTP_USER and a dedicated non-production app password in SMTP_PASS. No production credentials, shell arguments, screenshots or transcripts. Keep this file private.
2. Confirm the configured sender under Gmail Settings, Accounts and Import, Send mail as. Follow [Google's alias instructions](https://support.google.com/mail/answer/22370). Never silently substitute the login mailbox. Verify SPF, DKIM and DMARC alignment with the domain administrator.
3. For authorized manual checks only, enable EMAIL_NOTIFICATIONS_ENABLED=true. Run `npm run email:verify` interactively. This checks DNS, connection, STARTTLS and authentication without sending. It cannot confirm sender acceptance.
4. Only with explicit approval for one specific inbox, set EMAIL_TEST_RECIPIENT to that address and run `npm run email:test`. Type SEND, a space and that exact normalized address locally. Inspect the received From header for GreenFuel CRM <noreply@greenfuelenergy.in>. Stop on rewriting or delivery problems. Verify both text and HTML. Clear the recipient and disable mail after testing. The loopback link is for the same PC.
5. Automated tests must use mock delivery only. Run `npm test` and the approved test-access.ps1 -Suite Outbox against the migrated retained synthetic fixture. Require no other pending work. Never rerun the original empty installation suite.

## Operations and recovery

The future Windows supervisor or Task Scheduler can invoke `npm run email:worker` once per minute with overlap disabled. Inject a restricted runtime connection, explicit production environment, HTTPS APP_URL, mail secrets, EMAIL_NOTIFICATIONS_ENABLED=true and CONFIRM_EMAIL_WORKER=approved only into the approved process. No worker starts from a web request. Deployment is deferred. Review dedicated worker privileges and current assignment ownership before launch. Monitor oldest pending age, expired leases, FAILED/SKIPPED counts, quotas and authentication failures without logging addresses or payloads. Stop scheduling before credential rotation, revoke replaced app passwords and reverify.

Use [Nodemailer SMTP](https://nodemailer.com/smtp) and [Gmail guidance](https://nodemailer.com/usage/using-gmail). Port 587 requires STARTTLS with verified certificates, TLS 1.2 minimum, 10 second connection and greeting timeouts and 30 second socket inactivity timeout. Gmail may impose quotas, rewrite senders or block automated sign-ins. Confirm volume and deliverability before release.
