# Role-based access control (RBAC)

## Customer and dealer scope

Global administration governs contact writes, plant association and status changes. PLANT_ADMIN visibility is the union of active plant memberships matched against active customer links or the dealer routing plant. Scoped views exclude unrelated links and audit events. Other roles have no contact directory access. A dealer code grants no access.

## Geographic directories

Only a current global APPLICATION_ADMIN with access.manage can list, open, create, rename or change the status of states and zones. Plant membership grants no directory administration. Geographic records confer no employee access.

## Employee administration

Conservative default restricts list, search, detail, profile and role changes to Application Administrator. Never trust posted actor or scope. Ordinary onboarding and grants accept only the four plant roles with an active plant. Self or global access changes are refused. Login edits, grant changes and disablement revoke existing sessions. A separate action signs an employee out on all devices. Global self-service is limited to contact and display name.

## Phase 11A

Only access.manage can administer plants. Plant Admin has no delegated master rights. A direct request from an unauthorized employee returns to Home. Service calls independently deny unauthorized actors. New or edited plants never change employee roles.

## Phase 10B notification access

Only trusted server workflows may enqueue. No direct client delivery or address update endpoint exists. Provisioning requires access.manage. At enqueue and delivery require the active Field Engineer grant for the active assignment plant and a usable matching email. Final assignment ownership must be checked by the future assignment module before enabling real processing. The other four roles have email storage but no implicit subscription.

## Phase 10A navigation

Home and Account are available to active scoped employees. Future destinations are proposals. Application Administrator gets governance and global reporting, Plant Admin gets plant complaints and assignments, Field Engineer gets assigned visits, Plant Team gets receipt and pickup, and BRC gets repair and dispatch. Granting global reporting never grants operational edits.

## Phase 09B.3 account view

/account displays only the authenticated employee's display name and current grants, including names of active assigned plants. A global grant displays Global. No employee identifier or role supplied by the browser controls access. Expired, revoked, disabled or unscoped identities lose protected access. The account page grants no operational permissions.

## Phase 09 implemented scope

The server policy in src/features/auth/server/policy.ts is the executable allowlist. Fixed role codes map to permission keys in code. Database membership records supply current scoped grants. No editable permission tables or client-supplied actor claims. Missing users, inactive accounts, unknown actions and missing or mismatched plant IDs are denied.

| Grant | Current policy keys |
|---|---|
| APPLICATION_ADMIN, no plant | access.manage, settings.manage, audit.read, reports.global |
| PLANT_ADMIN, matching plant | complaints.create, complaints.assign, rtp.decide, reports.plant |
| FIELD_ENGINEER, matching plant and current assigned engineer ID | visits.record, rtp.request |
| PLANT_TEAM, matching plant | pickup.record, receipt.record, handover.record |
| BRC, matching plant | repair.record, spares.record, qc.record, dispatch.record |

Operational keys are policy tests only. Future commands must resolve plant, current assignment and workflow eligibility from the database before a write. Current internal provisioning requires a live Application Administrator session, a new unique employee, one active plant and one non-global role. Administrators cannot deactivate themselves or a global account through these commands. Global succession requires a separate controlled procedure. Plant Admin delegation, zone filtering, shared master changes, historic cross-plant access and closure permissions remain unresolved and unavailable.

Design baseline. Confirmed operational owners are fixed; proposed permissions implement least privilege. Authorization evaluates permission AND resource scope AND valid workflow transition. Deny by default; enforce in server services and endpoints, not only the UI.

## Role definitions

| Role key | Scope | Responsibility |
|---|---|---|
| APPLICATION_ADMIN | Global | Global read/dashboard/audit, manage organization-wide access and configuration; not routine complaint mutation |
| PLANT_ADMIN | Assigned plant(s) and permitted zones | Complaint registration, assignment/transfer, RTP approvals, operational reports and scoped master management |
| FIELD_ENGINEER | Own assigned complaints; permitted product history | Visit, inspect, remarks, on-site repair, outcome and RTP request |
| PLANT_TEAM | Assigned plant(s), eligible RTP records | Pickup/drop-off, gate receipt, GRN, handover |
| BRC | Assigned plant(s), eligible repair records | Diagnosis, repairs, spare parts, QC, final dispatch/delivery |
| Dealer intake (external capability, not internal role) | Submission only via valid dealer code/QR | Submit complaint, get acknowledgement; no internal read/list/export |

## Proposed permissions matrix
W = write/action and relevant read; R = authorized read; C = conditional/open decision; — = denied. All cells are scoped; APPLICATION_ADMIN reads global business data but does not bypass mutation controls.

| Action | App admin | Plant admin | Engineer | Plant team | BRC | Dealer |
|---|---|---|---|---|---|---|
| Global dashboard/audit | R | — | — | — | — | — |
| Manage global settings/roles | W | — | — | — | — | — |
| Manage operational user membership | W | C | — | — | — | — |
| Scoped master data | R | W | R | R | R | — |
| Register complaint | R | W | — | — | — | W* |
| View case / permitted history | R | R | R | R | R | — |
| Assign/reassign | R | W | — | — | — | — |
| Field visit and remarks | R | R | W | R | R | — |
| RTP request | R | R | W | R | R | — |
| RTP approve/reject | R | W | — | R | R | — |
| Pickup/gate/GRN/handover | R | R | R | W | R | — |
| Diagnosis, formal parts, repair | R | R | R | R | W | — |
| QC and ready for dispatch | R | R | R | R | W | — |
| Final dispatch/DC/courier | R | R | — | R | W | — |
| Delivery evidence | R | R | — | R | W** | — |
| Final closure/reopen/cancel | R | C | C | — | C | — |
| Scoped reporting/Excel | R (global) | R | — | — | — | — |

* Dealer public submission creates a restricted intake record only, never arbitrary role or access.
** BRC delivery recording and Plant Admin final closure are proposed pending confirmation.

## Authorization implementation
- Stable permission keys such as complaints.create, complaints.assign, visits.record, rtp.approve, receipts.create, repairs.update, spares.write, dispatch.create, reports.export, admin.users.manage.
- Central role-to-permission map; server checks current active account, relation to resource, plant/assignment, workflow state, and relevant field restrictions. Never trust role or plant IDs supplied by client.
- Application Administrator has global read and governed administrative actions; prevent self-escalation and removing the last active global admin; require auditable recovery procedure.
- Plant Admin cannot grant global admin or access another plant by guessing ID. Reassignment removes former engineer edit access promptly; historical access limited to approved case/history policy.
- Dealer code/QR is not proof of identity. No existing customer/product lookup, internal dashboards, exports, or attachments for dealer; use non-enumerable acknowledgement, validate and rate-limit.
- Test all positive and negative combinations, direct API ID guessing, cross-plant requests, exports and attachment access. Audit permission changes and operational writes.
