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
