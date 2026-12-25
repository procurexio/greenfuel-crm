# Role-based access control (RBAC)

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
