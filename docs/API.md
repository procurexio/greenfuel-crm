# API design — proposed contracts

## Phase 25C

| Endpoint | Purpose |
|---|---|
| GET /search?q= | Up to 8 cases the person can open, with the page for their role. From 2 characters |
| GET /alerts, POST /alerts | Bell content. POST marks one (`id`) or all as read |
| POST /photos?complaint=&kind= | One JPEG body, at most 900 KB, same origin |
| GET /photos/{id} | The picture, after an access check. Private cache for 5 minutes |
| /set-password?token=, /forgot-password | Public pages for password links |

All answer 401 without a session, 403 without access and 409 with a message for a business rule. Server actions: saveNote, passwordLink, savePassword, requestLink.

## Phase 25B

The complaint save action also accepts confirm, link, repair, return, again, cancel and settle, each with id, version and reason. link adds mode, serial and modelId. cancel and settle add remarks as the category. The shipping action accepts kind problem with the dispatch id, complaint version and reason. Write conflicts are retried up to three times before an error is shown.

## Phase 23

GET /reports pages filtered report results. GET /reports/export reapplies scope and filters, ignores pagination, records authorized generation and returns a private XLSX response. Above 2,000 rows it returns 413. See REPORTING.md.

## Phase 22

GET /complaints/pending reads scoped open cases and counts. The complaint save action accepts escalate with id, version, kind (raise, follow or resolve) and required remarks. Closure appends its own terminal event when needed.

## Phase 21

POST /dealer/complaint/submit accepts same-origin JSON only, capped at 32 KiB while streaming. Strict validation, honeypot, database counters, active route checks, payload-bound request UUID and generic rejection. Success returns only reference and registeredAt. No separate credential discovery or public case lookup.

## Phase 20

/incoming confirms a scoped dispatch by ID and complaint version. /complaints accepts close and reopen with version checks. Repeat registration reuses create with a new request UUID and previous reference. Server checks determine the restored stage.

## Phase 19

The /incoming shipping action accepts dc, prepare or dispatch with RTP UUID and current complaint version. Eligibility and permissions are recalculated server-side. Search includes scoped DC, courier and tracking references. No third-party calls.

## Phase 18

/incoming supports stage, search and page filters. Its server action validates the RTP request, complaint version, performer and action-specific fields. /returns provides authorized oversight. No dispatch operation is exposed.

## Phase 17

Authenticated /returns reads and its server action use approved RTP identifiers. Writes recheck plant scope, role, complaint version and permitted next action. /incoming is read-only for scoped BRC handovers.

## Phase 16

/complaints/rtp supports scoped status counts, search, paging and request detail by UUID. The saveRtp action handles submit, approve and reject. It derives identity from the session. Decision commands require explicit review confirmation.

## Phase 15

My Complaints detail accepts schedule, reschedule and report through submitVisit. The server resolves the current session, complaint ID, assignment ID and version. No client status or employee identity is accepted. Admin complaint filters include visit states and pending serial evidence.

## Phase 14

The complaint save action accepts versioned assignment and notification recovery commands. /my-complaints supports search, status and page, with ?id=<complaint UUID> for current-assignment details. Out-of-scope records are unavailable.

## Phase 13

/complaints supports filters, pagination, ?new=1 and ?id=<uuid>. Authenticated server actions perform scoped customer and serial searches and save intake, versioned edits or IT model review. No public submission endpoint.

## Phase 12C read projections

When id is present, page selects the registered units on customer and dealer detail or the registration history on unit detail. Results are bounded to ten with one lookahead. No ownership mutation endpoint.

## Unit registry

Protected /administration/units accepts q (case-sensitive serial or model substring), model status, sort (serial or model), page, id or new=1. The strict saveUnit action handles register and edit. Unknown and out-of-scope IDs produce the same missing detail. No public serial service.

## Product Models

Protected /administration/models accepts q, status, sort (code or name), page, id and IT-only new=1. saveModel accepts create, edit, activate and deactivate. Immutable code edits are rejected. There is no public endpoint.

## Phase 12A.1 delegated actions

saveEmployee, saveCustomer and saveDealer check live actor permissions. Employee IDs, plant IDs, role values and form parameters are untrusted. The customer links action updates only authorized associations while preserving others. After loss of visibility the action returns to the directory. Plant and geography actions remain global. No public API added.

## Contact directories

Protected /administration/customers and /administration/dealers use q for name or code, status, sort (name or code), page, id and new=1. Scope applies before counting, listing and looking up details. Unknown and inaccessible records share the same missing-record response. Phase 12A.1 delegates bounded writes through saveCustomer and saveDealer. No public endpoints or exports.

## Geographic administration

Protected /administration/zones and /administration/states accept q, status, page and either id or new=1. The savePlace server action checks the directory and session before calling the authorized transactional service. Create takes code and name. Edit takes id and name. Activate and deactivate take id. There is no public lookup or delete operation.

## Employee administration

GET /administration/employees supports q, status, role, sort, page, id or new=1. saveEmployee is a protected Server Action for create, edit, activate, deactivate, grant, end and revoke. No dedicated REST or password recovery endpoint.

## Implemented administration routes

GET /administration/plants accepts q, status, page, new=1 or id. The savePlant Server Action handles create, edit, activate and deactivate. No destructive action or public API.

Not implemented. Finalize schema, permission policies and request/response contracts before exposing routes. Use Next.js Route Handlers only where HTTP API is useful; server-rendered pages/actions can call the same services. All internal operations require active session + role + record scope + valid transition. Use typed Zod schemas, safe projections and consistent errors. Do not accept client-supplied role, actor, authorized plant scope or complaint status as arbitrary truth.

## Candidate v1 endpoints

| Method / path | Action | Authorized owner |
|---|---|---|
| POST /api/v1/dealer/complaints | public submission with valid dealer code or token, validated fields, idempotency/rate limiting | Dealer submission capability |
| GET /api/v1/complaints | scoped list with pagination, filters, SLA | permitted internal roles |
| POST /api/v1/complaints | manual registration | Plant Admin |
| GET /api/v1/complaints/:id | scoped detail/history | permitted roles incl. App Admin |
| POST /api/v1/complaints/:id/assignments | assign/reassign | Plant Admin |
| POST /api/v1/complaints/:id/visits | schedule/record visit attempt | assigned engineer |
| PATCH /api/v1/complaints/:id/visits/:visitId | allowed visit changes | assigned engineer |
| POST /api/v1/complaints/:id/rtp-requests | request RTP | assigned engineer |
| POST /api/v1/rtp-requests/:id/decision | approve/reject | Plant Admin |
| POST /api/v1/complaints/:id/pickups | pickup/drop-off details | Plant Team |
| POST /api/v1/complaints/:id/receipts | gate/plant GRN | Plant Team |
| POST /api/v1/receipts/:id/handover | BRC handover | Plant Team |
| POST /api/v1/complaints/:id/repair-jobs | diagnosis/repair job | BRC |
| PATCH /api/v1/repair-jobs/:id | allowed repair changes | BRC |
| POST /api/v1/repair-jobs/:id/parts | formal spare record | BRC |
| POST /api/v1/repair-jobs/:id/quality-checks | QC pass/fail | BRC |
| POST /api/v1/complaints/:id/dispatches | DC and shipment | BRC |
| POST /api/v1/dispatches/:id/delivery | delivery record | BRC (proposed) |
| POST /api/v1/complaints/:id/close | authorized final closure | Plant Admin (proposed) |
| POST /api/v1/complaints/:id/repeat | separate complaint linked to prior | Plant Admin |
| GET /api/v1/products/:id/history | scoped serial history | permitted internal roles |
| GET /api/v1/reports/summary | authorized dashboard metrics | App Admin / Plant Admin |
| GET /api/v1/reports/export | filtered .xlsx export | App Admin / Plant Admin |
| GET /api/v1/notifications | own notices | authenticated user |
| PATCH /api/v1/notifications/:id/read | mark own notice read | recipient |

Master data/user management and attachment routes will be specified after field and permission design. Use action-specific endpoints, not arbitrary status mutation, especially for RTP/QC/dispatch. Avoid public serial lookup or dealer complaint list.

## Contract conventions
- ISO 8601 UTC timestamps; API enum codes mapped to human labels in UI. Use pagination and stable sort; validate filter/sort inputs.
- Responses use typed data and structured error code/message with field errors where useful. Standard HTTP status semantics: 400/422 validation, 401 unauthenticated, 403/404 authorized-resource failure policy, 409 conflict/stale state, 429 rate limit, 500 generic failure.
- Keep error text free of internals and sensitive data. Avoid confirming record existence to unauthorized actors.
- Verify idempotency/duplicate prevention for submissions, assignment notifications and dispatch; use optimistic version or transaction lock.
- Export only authorized fields and rows with safe spreadsheet cells, filters and rate/resource limits.
- Define OpenAPI or equivalent typed contracts after finalization; update this file when signatures change.
