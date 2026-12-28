# Decision log

## Phase 25E, 29 December 2026

Requested by the project requester.

- Sign-in code by email for the Application Administrator, at every sign-in. It applies to developers as well, because they also see the whole system.
- The administrator's email is given at creation on the server and is never editable in the CRM. The same holds for login ID, password reset and role.
- One role per person. Someone who really does two jobs needs a decision, not two roles.
- An email is never reused, so nobody inherits an earlier person's account or messages.
- Developers see no customer data. Errors are stored without names, numbers and addresses.

## Phase 25D, 29 December 2026

Requested by the project requester. GreenFuel confirmation is open as D8 in UAT_FEEDBACK.md.

- The tracking link is public and read only. Rating is a separate link, because a page that is passed around must not change anything.
- Links are signed, not stored. A forged link is refused before any query. They cannot be withdrawn one by one: only closing plus 60 days, or a new DEALER_QR_KEY, ends them. That is acceptable because the page shows no personal data.
- Customer emails are approved for five moments and the tracking link. Outside production they reach only EMAIL_TEST_RECIPIENT.
- The delivery challan says it is not a tax invoice. SAP stays the only source of invoices.
- Plant Admins see the activity log of their own plants, IT sees all of it.

## Phase 25C people, photos and messages, 29 December 2026

Requested by the project requester. GreenFuel still confirms D6 and D7 in UAT_FEEDBACK.md.

- Passwords. Only the employee ever knows it. New employees and people who forgot it choose one from a one-time link by email. An administrator without working email passes the link on. IT can send links to everyone except Application Administrators. A Plant Admin can send them to operational staff of their own single plant. Application Administrators use the forgot-password page, so they need an email address. This supersedes the Phase 11B rules "no credential emails" and initial passwords typed by an administrator.
- Email addresses are unique among active employees, because they also sign in.
- The web process holds SMTP settings, so that a link is never written to the database.
- Photos. JPEG only, shrunk in the browser to at most 1600 pixels and 900 KB, metadata removed again on the server, 40 per case. Stored as files outside the web root with a digest in the database. They cannot be changed or removed in the app. How long to keep them is open.
- Notes are visible to everyone who can open the case, including the Repair Centre, and cannot be edited.
- The Repair Centre cannot search by customer phone number, because it does not see one.
- IT can read photos and notes of every case but does not add any.
- The bell is not tied to email policies.

## Phase 25B workflow completion and interface, 28 December 2026

Requested by the project requester, who asked for every blocked path to be fixed using standard after-sales practice. The rules below are standard-practice defaults. GreenFuel still needs to confirm them (UAT_FEEDBACK.md D2 to D4). They supersede the matching open items in Phases 13, 15, 17, 18, 19 and 20.

- Serial checks. An observation is settled when it matches the linked unit, when an unreadable plate is followed by a matching reading, or when the Plant Admin records a decision with a reason. A real mismatch always needs a decision, even after a later match. Observations are never edited.
- Product link. The Plant Admin can link or register the unit for a manual complaint, or correct a wrong link, until the Repair Centre accepts the product. The serial must equal the last one read from the product. The registry record itself never changes and ownership is not transferred.
- Repair review. The Plant Admin sends the product back to diagnosis, returns it without repair, or settles the case (replacement, scrap, refund). A return without repair needs a challan but no quality check.
- Cancellation. The Plant Admin can cancel while the product is still with the customer and no approval is pending. It freezes the SLA like a closure and can be reopened to the earlier stage.
- Site review. The Plant Admin can send a site-resolved case back for another visit.
- Delivery. BRC can record a delivery problem while the shipment stays open. A lost shipment is settled by the Plant Admin. A second dispatch on the same return is still out of scope.
- Recommending plant repair sends the approval request in the same action. The separate request remains as a fallback.
- Plant dates use India Standard Time regardless of the server timezone.

Still open: warranty and paid repairs, ownership transfer, holidays and SLA holds, escalation recipients.

## Phase 25 dealer inspection

GreenFuel approval relayed by the requester on 27 December 2026 supersedes the earlier blanket pre-assignment unit requirement. Only public complaints with no reported serial qualify. After customer verification, the scoped Plant Admin may assign an inspection. Unavailable attempts and reassignment remain allowed. The engineer records the physical serial on an inspected FOLLOW_UP visit without repair or resolution. Further visits and RTP wait for scoped Plant Admin linkage or registration matching the exact case-sensitive observation. Preserve the original submission. Known serials still require linkage before assignment.

Developer approvals cover local synthetic setup, test verification and migration 0018 on both local databases. Windows 11 Pro is the stated production OS. Other decisions in UAT_FEEDBACK.md remain open. No additional event activation.

## Phase 24A

Assignment remains enabled. Additional internal events are proposed, individually opt-in and subject to business approval. Threshold activation excludes pre-existing backlog. Recurring reminders, designated escalation recipients and external delivery remain unresolved.

## Phase 23

Approved Asia/Kolkata reporting dates and one count per closure event with a separate distinct complaint count. Preserve history through reopening. Final resolution duration applies only to currently closed cases. Use independent geographic snapshots. See REPORTING.md.

## Phase 22

A scoped Plant Admin can raise one open internal escalation per overdue or critical case, follow up and resolve with notes. Closing the complaint ends any open escalation. Reopening permits a fresh escalation. No reassignment or email follows automatically. Calendar exceptions, holidays, holds, recipients, reminder intervals and deadlines remain open.

## Phase 21

Approved per-dealer opt-in. QR revocation preserves code entry. Disabling intake or transferring a dealer revokes its QR. Transfer leaves intake disabled and existing cases at their original plants. Public assignment requires verified customer and unit. Dealer distribution, production traffic thresholds, evidence and new emails remain open.

## Phase 20

Approved 2026-12-27. Scoped Plant Admins close verified site resolutions or confirmed deliveries. Only they may reopen a premature closure with a reason. Restore the saved review stage. Freeze elapsed days and band at closure. On reopening count all time since registration, including closed time. These decisions supersede the corresponding A-006, O-01 and O-03 questions. Calendar exceptions, cancellation and additional emails remain open.

## Phase 19

External DC numbers are unique per sending plant after trimming, with exact case. Only verified missing destination fields may be completed. Preserve existing complaint values and use courier only. One serialized return has one DC, one plan and one physical dispatch. AWBs may repeat. Official issuance and printing, alternate destinations, correction authority, cancellation, split shipments, redispatch, carrier exceptions and new email triggers remain open.

## Phase 18

Use one job per handover with multiple repair cycles. Completion and pending QC share one stage. The handover reference, event sequence and QC UUID identify the job, activity and inspection. Optional part codes and historical descriptions avoid a mandatory stock master. No mandatory independent QC performer. Administrative review disposition and new notifications remain open.

## Phase 17

Use globally unique external GRN numbers. Keep one collection mode per approved request and preserve each attempt. Serial adjudication, evidence uploads, SAP integration, separate BRC acknowledgement and additional notifications remain open.

## Phase 16

A current engineer submits against the latest RTP recommendation, including after reassignment. Keep the visiting engineer, requester and decision maker distinct in history. Rejection returns to FOLLOW_UP. Resubmission needs a later recommending visit. Approval authorizes return only. Serial discrepancies stay open.

## Phase 15

Preserve reported, registered and observed serials separately. Case-sensitive discrepancies, unavailable inspection serials and observations without verified links appear in Pending verification. A later match cannot clear earlier evidence automatically. Review is read-only until correction authority and adjudication rules are approved. One upcoming appointment at a time and explicit scheduling of follow-ups are implementation defaults.

## Phase 13

Keep unlisted models on the complaint until IT associates an approved catalog entry. That decision alone cannot verify a unit. Unknown serials remain nullable. No changes to registry uniqueness or ownership.

Provisional form defaults require complaint date, source, plant, customer, phone or email, service address, state, issue, description and a model or model report. Manual Dealer source requires a routed dealer. Repeat links require the same plant and customer. Age uses completed 24-hour periods from registration. Business calendars, pauses, closure and reopening remain open.

## Phase 12C — approved boundaries

Show initial customer and dealer associations and scoped read-only registration history. Keep the registering plant fixed. Defer ownership and dealer changes, cross-plant service rules, replacement lineage and all warranty decisions. The earlier O-06 normalization question is resolved for verified units only. Mismatch adjudication and verification workflows remain open.

## Phase 12B.2 — approved physical unit rules

Plant Admins register verified units for an authorized plant using an active catalog model. IT reads globally. No other standalone visibility. Preserve the submitted serial, trim only outer ASCII spaces for a globally unique case-sensitive key of 1–128 printable ASCII characters. Preserve zeros, punctuation and internal spaces. Unknown or unverified intake remains separate. Optional linked customer and routed dealer are fixed at registration. Corrections and transfers require a future decision. Only invoice reference, purchase date and remarks are editable.

## Phase 12B.1 — confirmed catalog authority

Decision 1 supersedes open model creation authority in 12A.1. Only the Application Administrator (IT) administers the central catalog and reviews model audits. Plant Admins may search, inspect and later select active models. Inactive references remain available for history. No direct catalog access for other roles. Serialized registry, ownership and warranty decisions remain separate.

## Phase 12A.1 — confirmed organizational hierarchy

Aman confirmed IT governance by APPLICATION_ADMIN and operational responsibility by PLANT_ADMIN. This supersedes the exclusive employee administration defaults of Phase 11 and read-only contact rights of Phase 12A below. Earlier records remain historical. Plant Admins can change profiles and status only for staff or customers at exactly one authorized plant, even if they administer every linked plant. Shared changes are limited to local operational grants or customer links with at least one remaining. IT controls identity corrections, cross-plant matching and dealer transfers. No exceptional access path or new role is approved.

## Phase 12A customer and dealer scope

Confirmed for individuals and companies. Contacts may share phone numbers or email addresses. Global Application Administrators manage shared customers and explicit plant links. Plant Admins have read-only access through their active links. Global administrators manage dealers and explicitly route each to one active plant. Only that plant's Plant Admins have scoped read access. Dealer login, QR credentials and public intake remain outside this decision.

## Phase 12A.0 scope

Confirmed independent state and zone directories managed only by global Application Administrators. No zone grants or regional routing. O-02 still needs mapping and historical visibility decisions. O-04 does not authorize SAP invoice generation, integrations or warranty rules. O-05 dealer routing and issuance remain open. O-06 requires explicit canonicalization, unverified intake, correction and replacement decisions.

## Phase 11B conservative defaults

Only the Application Administrator manages employee access until delegation is approved. Optional normalized email permits existing nulls and shared addresses. Confirm mandatory roles, uniqueness, mailbox verification and authorized editors before workflow rollout. The global administrator may update their own display name and contact address only. Keep global login, grants and status protected. An employee must retain a usable role. Grant replacement access before ending the old membership. Disablement blocks sign-in and retains memberships and history. Future complaint modules must guard unresolved work and reassignment.

Onboarding reuses scrypt creation with a privately supplied 15–256 character password and confirmation. Deliver it through an approved private channel. No credential emails. Proposed recovery needs verified identity, short-lived single-use hashed reset tokens, throttling, audit, mandatory session invalidation and separately approved first-login, MFA and emergency recovery policy. No password change or recovery flow is live.

## Phase 11A

Aman confirmed SMTP verification, controlled delivery, the received sender noreply@greenfuelenergy.in and development password rotation plus local URL update. Operator-reported results. The email CLI warning is Node reparsing untyped generated Prisma TypeScript as ESM. Retain existing package semantics to avoid changing config and CLI loaders. Plant codes are provisionally trimmed and uppercased. Deactivation conservatively blocks unended grants and outstanding deliveries. Review future complaint dependencies before workflow rollout.

## Phase 10B confirmed email channel

Aman confirmed internal email notifications, stored employee addresses for recipient roles and the existing one-per-assignment rule. Approved local migrations separately after test verification. Additional triggers, escalation, email uniqueness, mailbox sharing, required roles and address change policy are open. Proposed engineering defaults are documented in [notifications](NOTIFICATIONS.md). Nodemailer 11.2.0 requires Node 20 or later per npm metadata and runs on local Node 24.22.1. Pinned @types/nodemailer 8.0.2 covers the SMTP API used here.

## Phase 09B.3 local acceptance

The operator authorized test migration, isolated synthetic tests, development migration and first administrator bootstrap separately. Retain A-013 authentication, use fixed /account for employee acceptance, and keep brand tokens provisional. No approval for production, recovery, MFA, zone policy, master data changes or operational workflows.

## A-015 — Host edition correction, Aman, 25 December 2026

The future production host runs Windows 11 Pro x64 per Aman's inspection. This corrects the Windows Server edition assumption in A-014 and earlier documents while preserving the selected stack and local-only development/testing requirement. Reconcile NFR-04 with the host owner before release. The [reported inventory](DEPLOYMENT.md) is preliminary. Require verified database TLS, listener and network review, supported operating conditions and explicit release approval. No deployment authorized.

## Phase 09B — 25 December 2026

A-014. Aman selected local Windows development and testing, with a future isolated supervised Node.js and Next.js production server behind Nginx on GreenFuel's shared Windows Server. Use PostgreSQL and win-acme with Let's Encrypt PEM export. This supersedes the IIS candidate and server-side test environment assumptions. No production action authorized. Review the [deployment gates](DEPLOYMENT.md), including Windows Nginx limitations.

Local tools use separate owner, migrator and runtime identities. The first administrator is provisioned only through an explicitly targeted local operator process. Explicit production configuration is separate from NODE_ENV. Test database creation and migration still require authorization, followed by successful database checks and separate development approval. No new complaint policies.

## Phase 09 — 25 December 2026

A-013. Aman authorized administrator-controlled employee credentials, revocable sessions, scoped RBAC and preparation of the first migration for review. No public sign-up, migration execution or production access. This supersedes the local authentication deferral under A-012. No new operational business policies confirmed.

- Compatibility review found next-auth 4.24.15 declares Next 16 and React 19 peer support. The @auth/prisma-adapter 2.11.3 peer range admits Prisma Client 7, but the [adapter schema](https://authjs.dev/getting-started/adapters/prisma) differs from the reviewed employee model. The [Credentials provider](https://next-auth.js.org/providers/credentials) requires JWT sessions. Choose opaque database sessions with live grant checks and immediate server-side revocation on subsequent requests. See [session trade-offs](https://authjs.dev/concepts/session-strategies). No Auth.js dependency or claim of tested adapter integration.
- Use Prisma Client and adapter-pg 7.10.1 with the pinned CLI. Preserve the 33-model draft and use eight tables now. Fixed permission keys remain in server code. SQL guards and transaction boundaries are documented in [DATABASE.md](DATABASE.md).
- Local technical defaults use lowercase ASCII login keys, 15–256 characters on new passwords, no password trimming, Node scrypt with random 16-byte salt, N=131072, r=8, p=1 and constant-time comparison. Unknown users incur the same derivation. See [OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) and [session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html). The eight-hour lifetime and throttle limits are reviewable local defaults.
- O-07 still covers first-admin provisioning, succession, recovery, MFA, identity integration and hosting. Local PostgreSQL installation and migration acceptance remain separate. O-02 zone scope and shared-master decisions remain open.

Each entry distinguishes a confirmed requirement from a proposed implementation detail. When confirmed, add date/source and affected documents; never erase prior decisions.

## Confirmed — GreenFuel answers provided by Aman, 25 Dec 2026

| ID | Decision | Effect |
|---|---|---|
| D-001 | Plant Admin approves RTP (the operational Admin role is now Plant Admin). | No engineer self-approval. |
| D-002 | BRC handles final dispatch. | Plant Admin monitors but does not perform dispatch by default. |
| D-003 | Every physical product has a unique SN. | Serialized unit entity and unique constraint; history by unit. |
| D-004 | SAP generates invoices; after-sales uses Delivery Challans. | No CRM invoice generation; DC records and workflow. |
| D-005 | Call/WhatsApp/email complaint entry is manual for now. | No automation or messaging integration in initial implementation. |
| D-006 | SLA bands: 0–2 green, 3–5 yellow, 6–7 red, >7 critical red. | Central calculation and consistent indicators. |
| D-007 | Dealer code / QR submitted complaints. | Public intake form, no internal CRM read access or dealer login assumed. |
| D-008 | One Application Administrator with global visibility; Plant Admin owns earlier operational Admin duties. | Separation of global administration and plant operations. |
| D-009 | Responsive website, no native mobile app. | Single web codebase. |
| D-010 | Field engineers mention site repairs/parts in remarks; department/BRC adds formal spares. | Separate field remarks from spare-part records. |

## Architecture approval — Aman, 25 December 2026

A-001 approved in the design review. Use a modular monolith with one responsive Next.js App Router application and feature boundaries. Keep operational changes and associated history in a shared relational transaction.

Preferred stack approved for planning under A-001

- Strict TypeScript, Tailwind CSS, shadcn/ui, React Hook Form and Zod.
- PostgreSQL and Prisma ORM. Auth.js remains conditional on identity and compatibility review.
- Recharts for dashboards and ExcelJS for exports.
- Vitest, Playwright, ESLint, Prettier and Git.

See [architecture](ARCHITECTURE.md), [deployment discovery](DEPLOYMENT.md) and [progress](PROGRESS.md). Before installation verify exact versions and production configuration against official documentation and the existing Windows Server. No installation or deployment approved. O-01 through O-08 remain open.

## Proposed engineering decisions (review during design)

| ID | Proposal | Reason |
|---|---|---|
| A-001 (approved above, original proposal retained) | Next.js/TypeScript modular monolith, PostgreSQL, Prisma | Single deployable, relational integrity, clear modules. Verify environment and versions. |
| A-002 | Role policies and plant/assignment-level scope; default deny | Least privilege. Global read does not imply operational write. |
| A-003 | Store canonical unique serial on physical unit and original reported/observed SN on complaint/visit | Preserve history and avoid mistaken product links. |
| A-004 | Use opaque, revocable, scoped QR token or validated dealer code for intake; rate limit; never expose customer history | Dealer code is not authentication. |
| A-005 | Use elapsed whole days from registration (floor of elapsed 24-hour intervals), stop at closure; no automatic pause or reassignment reset | Deterministic, pending business confirmation; parameterize clock policy. |
| A-006 | Site resolution recorded by engineer; Plant Admin final closure/reopen; BRC records delivery | Proposed separation of duties; confirm. |
| A-007 | Store DC number/reference and document; optionally generate an approved template within CRM | Exact issuing system, format, numbering and billing integration are unresolved. |
| A-008 | One initial Application Administrator, individual credentials, MFA recommended; securely controlled recovery | No shared admin account or unrestricted public admin creation. |
| A-009 | Model plants explicitly, with plant-scoped membership and reporting | Avoid hardcoding single plant; confirm deployment hierarchy. |
| A-010 | Notification record per assignment, in-app first | Reliable single event. Additional channels require agreement. |

## Open decisions (ask when relevant)
- O-01: Confirm whether SLA uses calendar day boundaries, elapsed 24h, business days, hold pauses, holidays, and whether stage-level SLA differs; define closure/reopen clock behavior.
- O-02: Confirm plant/zone mapping, plant count, multi-plant membership and access to cross-plant historical units.
- O-03: Confirm exact closure, delivery confirmation, cancel/reopen and exception handling permissions; whether engineer site resolution automatically closes.
- O-04: Confirm DC issuing system (CRM/SAP/other), formats, fields, numbering, invoice/GRN/challan samples and any SAP API requirement. No SAP API assumed.
- O-05: Confirm dealer code/QR distribution, intake required fields, whether dealer contacts should be verified, abuse mitigation and who owns routing for each dealer.
- O-06: Confirm serial verification/mismatch handling, approved canonical normalization, registration before verified SN and warranty/replacement rules.
- O-07: Obtain authorized server details, user volume, backup/storage, data migration, actual database availability, authentication/account recovery and access policy.
- O-08: Confirm report columns, period definitions, attachment limits, notification channel and retention.

## Database review — 25 December 2026

Aman requested sensible defaults for review. **0 of 10 business answers confirmed.** These recommendations inform the [preliminary dictionary](DATABASE.md) only. They do not grant permissions or change D-001 through D-010. Record each eventual answer with date, source and affected documents.

| # | Question | Recommendation for review | Dependency if changed |
|---|---|---|---|
| 1 | Plant count | Support one or many plants and create only verified plants. Actual count unknown. | O-02 determines seed records, membership and regional mappings. |
| 2 | Complaint plant | One owning plant per case. Manual entry selects an authorized plant. Dealer entry uses an unambiguous server-side mapping. Reject ambiguous routing before registration. | O-02/O-05 may need dealer-to-plant or region mapping and a routing queue. |
| 3 | Dealer administration | Scoped Plant Admin creates and revokes dealer codes and QR credentials, with global audit visibility. | O-05 determines issuer permissions and shared dealer ownership. |
| 4 | Dealer reference | Automatically allocate a unique reference in the successful creation transaction and return it after commit. | O-05 review-first intake would need separate submission identity, approval and registration timestamps. |
| 5 | Serial mismatch | Engineer or gate staff records observations. Scoped Plant Admin reviews evidence and corrects the link with a reason. Preserve raw values. | O-06 determines reviewer scope, pending cases and normalization rules. |
| 6 | Closure | Engineer records site resolution or BRC records delivery. Plant Admin performs separate closure after checking evidence. | O-03 determines transition actor and guard per path. |
| 7 | Reopen | Reserve audited Plant Admin reopening for erroneous closure. A repeat fault always gets a new linked case under FR-26. | O-03/O-01 determine whether reopening exists and how aging resumes. |
| 8 | DC | Initially record an externally issued DC and attach its copy. Defer printable generation. | O-04 may require issuer, template versions, numbering series and unique scope. |
| 9 | SLA | Count all elapsed hours including Sundays, holidays and holds under A-005. Stop at closure. | O-01 may require calendars, timezone and pause intervals. |
| 10 | Files | Start with JPEG and PNG photos and PDF documents. Defer video, archives and editable documents pending capacity and scanning review. | O-08/O-05 determine audience, MIME allowlist, size, count, retention and public upload policy. |

Technical proposals for review include UUID keys, scoped membership grants, one current assignment, versioned status history, immutable evidence references, assignment-based notification deduplication and transactional command receipts. The preliminary model does not approve any new workflow or finalize the Prisma schema.

## Relational baseline accepted — Aman, 25 December 2026

A-011 records acceptance of the overall 33-table structure as a design baseline and authorization to prepare a Prisma review draft (removed, see Git history). The [database refinement](DATABASE.md) proposes deriving notification ownership through the assignment, distinguishing inspected visits and ordering repair events within each job.

The ten checklist defaults remain provisional (0/10 confirmed). O-01 through O-08 remain open, including identity storage, regional mapping, verification authority, workflow exceptions, shipping cardinalities and retention. No final schema, package version, migration or application initialization approved.

## Local foundation — 25 December 2026

A-012 supersedes the earlier deferral of local initialization. Aman authorized local setup, dependency installation, tests and candidate schema validation. This leaves production compatibility under O-07, migrations and business workflows pending. The following local selections are engineering choices. The exact dependency list and transitive resolution are in package.json and package-lock.json.

| Local selection | Compatibility basis |
|---|---|
| Node 24.22.1, npm 11.19.1 | Existing Windows [Node 24 LTS](https://nodejs.org/en/about/previous-releases) meets the overlapping framework, CLI and test engine ranges. Use [npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci) for repeatable setup. |
| Next 16.5.3, React and React DOM 19.3.1 | [Manual App Router installation](https://nextjs.org/docs/app/getting-started/installation) preserves the existing repository. Match the [React](https://react.dev/versions) pair and Next plugin version. |
| Strict TypeScript 5.9.3 and Zod 4.6.7 | [TypeScript 5.9](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-9.html) meets [Zod](https://zod.dev/) and Prisma prerequisites and stays within the reviewed Next tooling range. |
| Tailwind and PostCSS plugin 4.3.5 | Follow the [Next integration](https://tailwindcss.com/docs/installation/framework-guides/nextjs) and [manual shadcn/ui setup](https://ui.shadcn.com/docs/installation/manual). Keep Card source, aliases and CSS variables in the repository. No global UI CLI. |
| ESLint 10.17.0, TypeScript ESLint 8.77.0, Prettier 3.10.3 | Use the [Next plugin](https://nextjs.org/docs/app/api-reference/config/eslint) directly with React Hooks and [ESLint](https://eslint.org/docs/latest/use/getting-started) flat configuration. Bundled React/import plugins in the full preset have older peer limits. [Prettier](https://prettier.io/docs/install) covers application and tooling, leaving historical documents untouched. |
| Prisma CLI 7.10.1 | Stay on the [Prisma 7](https://www.prisma.io/docs/orm/reference/system-requirements) line used by the draft. No client, driver, database server or connection needed for validation. Recheck client and adapter compatibility before persistence work. |
| Vitest 5.1.2 and Playwright 1.66.1 | [Vitest](https://vitest.dev/guide/) runs isolated unit tests. [Playwright](https://playwright.dev/docs/intro) tests the built loopback server. |

The npm registry's stable release metadata also identified React Hook Form 7.94.0, Recharts 3.11.3, ExcelJS 4.4.0 and next-auth 4.24.15 as candidates only. Recheck peers, maintenance and security when their features are authorized. No provider, adapter or production PostgreSQL version has been selected.

## Phase 24B review, no new approvals

Public dealer complaints still require a verified customer and linked unit before assignment. An unknown serial therefore blocks the engineer who might identify it. GreenFuel must decide whether to permit a restricted inspection path. Do not bypass verification. Manual intake retains pending identification.

Before rollout resolve real plant and geography mapping, master import validation, discrepancy authority, unsupported case handling, access recovery, retention, incident ownership and notification requirements. Agree MFA, first-login changes and password recovery with IT. Confirm a manual fallback or block affected cases for cancellation, failed delivery, lost shipments and redispatch.

Keep cross-plant history and servicing, ownership transfer, warranty duration and eligibility, paid repairs, unrepairable units and replacement lineage out of scope pending approval. Evidence and signatures, separate BRC acknowledgment, parts master, GRN/DC printing, holiday and hold rules, escalation intervals, mandatory email, additional internal and external mail remain deferred unless required for launch.

## Phase 25 local U25 setup

Requester authorized synthetic data in greenfuel_dev through ordinary administration and workflow actions. One existing Application Administrator is reused. Demo geography and plant names have no authority as actual GreenFuel mappings. No backdating, fabricated outcomes, real contacts, notification activation or release approval. Open business decisions and production gates remain as recorded above.

## Mobile app

GreenFuel ordered a native app for employees. This replaces the statement in AGENTS.md that native apps are out of scope. The owner of AGENTS.md should change the sentence.

| Decision | Reason |
|---|---|
| The app uses `/api/v1` in this project and an ordinary session | One place for rules, one way to end access |
| Commands carry a key that is stored with the change | A phone repeats a request when the answer was lost |
| Push has its own list of approved events | Approval of email does not approve push |
| Builds are handed out behind personal links | No store and no public file |

Open: length of a session in the app (now 8 hours), push events besides assignment, emails with installation links, blocking old versions.
