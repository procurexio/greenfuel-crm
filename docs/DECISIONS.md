# Decision log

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

A-011 records acceptance of the overall 33-table structure as a design baseline and authorization to prepare a [Prisma review draft](greenfuel.draft.prisma). The [database refinement](DATABASE.md) proposes deriving notification ownership through the assignment, distinguishing inspected visits and ordering repair events within each job.

The ten checklist defaults remain provisional (0/10 confirmed). O-01 through O-08 remain open, including identity storage, regional mapping, verification authority, workflow exceptions, shipping cardinalities and retention. No final schema, package version, migration or application initialization approved.
