# Role-based access control (RBAC)

## Accounts and roles

- One person, one role, one plant. "Change role" on the employee replaces the old role in one step and signs them out. An engineer must hand over open complaints first.
- There is one Application Administrator. Developers are separate accounts. Both are created and changed only with scripts/local-access.ps1, or deployment/windows/migrate.ps1 on the server. The CRM shows them and cannot change them. The database refuses it too.
- Both need a second step at every sign-in: a code of 6 numbers to their email. No remembered devices. "Forgot password" does nothing for them, because the link would go to the same mailbox as the code.
- An email belongs to one person, also after they leave. Changing an employee's email signs them out, ends open password links and tells the old address.

| Developer | |
|---|---|
| Sees | System: health of the application, database, email and storage, which settings exist, sign-in counts. Errors: kind, place in the code, how often. Activity log without customer names |
| Can do | Mark an error as solved |
| Cannot | Open cases, customers, employees or reports, or change anything else |

## Own account

Every employee can view their own profile and access, change their own password after entering the current one, and end their own other sign-ins. Name, email and login ID stay with administrators.

## Password links, photos, notes, search and bell

| Action | IT | Plant Admin | Engineer | Plant Team | Repair Centre |
|---|---|---|---|---|---|
| Send a password link | Everyone except Application Administrators | Operational staff who work only in one of their plants | | | |
| Find and open a case | All | Own plants | Assigned to them | Own plants, after repair approval | Own plants, after handover |
| Read photos and notes | Same as opening the case | Same | Same | Same | Same |
| Add notes and photos | No | Any kind | Fault, serial plate, other | On arrival, serial plate, other | Fault, finished repair, other |

The rules are in src/features/cases/access.ts and requireWholeAccount in src/features/employees/service.ts. tests/admin/cases.test.ts and passwords.test.ts check who is refused.

## Mobile app

The app has no rights of its own. `/api/v1` calls the same services with the same session, so every line of this document holds there too.

| Action | Who |
|---|---|
| Register or remove a phone for push | Every employee, own phones |
| Make or cancel an installation link | Application Administrator |
| Approve an event for push | Application Administrator |
| Add, publish or withdraw a build, set the oldest build | Application Administrator |

## Calendar, activity log, papers and customer links

| Action | IT | Plant Admin | Engineer | Plant Team | Repair Centre |
|---|---|---|---|---|---|
| Visit calendar | All plants | Own plants, every engineer | Own visits | | |
| Activity log | Everything | Events of own plants | | | |
| Job sheet | Same as opening the case | Same | Same | Same | Same, without address and phone |
| GRN and challan | Yes | Own plants | | Own plants | Own plants, after handover |
| Copy the tracking link, read the rating | Yes | Own plants | | | |
| Email the tracking link | No | Own plants | | | |

Anyone holding a tracking link can read the status of that one complaint, without a sign-in and without changing anything. It shows the number, product, stage, visit date and courier. It never shows a name, address, phone or serial number. tests/admin/customer.test.ts checks this.

## Phase 25B

Serial decisions, repair decisions and another-visit requests need complaints.assign at the owning plant. Cancellation and settlement need complaints.close. BRC reports delivery problems with delivery.record. IT keeps read-only oversight and cannot record any of them. The My work list uses the same grants and shows only cases the signed-in person may open.

## Phase 25

Plant Admin verifies public customers and observed serials in scope. Unknown serials permit assignment for inspection only. Only the current engineer records the observation. See WORKFLOW.md.

## Phase 24A

IT controls internal policies, reviews global history and retries eligible failed or skipped records. Plant Admins see scoped complaint delivery status without catalog notices and retain existing current assignment recovery. No arbitrary send, address entry or employee self-service.

## Phase 23

Global and plant reporting permissions govern /reports and /reports/export. Each request rechecks the session and plant scope. Engineers, Plant Team and BRC get operational summaries only through their existing permissions.

## Phase 22

Pending Complaints and escalation history use complaints.read. IT has read-only global oversight. Plant Admins monitor active authorized plants and need complaints.escalate there for updates. Other roles keep their existing queues and scope.

## Phase 21

Dealer code and QR allow submission only. No dealer account, lookup, session or employee permission. IT governs dealer credentials globally. Plant Admins manage them at assigned plants. Access is rechecked for preview, mutation and routing. Complaint review and verification remain scoped to the original plant. IT handles catalog additions.

## Phase 20

BRC confirms delivery in its own plants. Plant Admins alone close, reopen and register repeats within scope. IT monitors globally. Closed records block assignment and operational mutations. Retained assignments preserve engineer history without preventing offboarding.

## Phase 19

BRC uses dispatch.record at active plants. Plant Admins monitor their plants in Plant Operations. IT has global read-only oversight. Plant Team sees progress. Assigned engineers see complaint status and permitted same-plant, same-customer, same-unit service history without destination snapshots.

## Phase 18

Only active plant-scoped BRC users write repairs, consumption and QC through /incoming. The performer must be an active BRC member of that plant. The recorder may be the performer. IT and Plant Admins monitor globally and by authorized plant respectively in /returns. Plant Team sees status only for repairs. Engineers retain assigned status and previous service summaries for the same unit, plant and customer.

## Phase 17

Plant Team members record movements at their active plants. Plant Admins monitor scoped returns and IT has global read access. BRC sees handed-over records at authorized plants through /incoming. Engineers can follow assigned case status. No return action grants serial correction authority.

## Phase 16

Only the current assigned engineer can submit. Plant Admins in the owning plant review and decide. The requester and current assignee cannot decide. IT has read-only oversight. The server checks live grants, assignment ID, complaint version and request state. Plant Team and BRC have no RTP access yet.

## Phase 15

Only the current engineer with an active account and plant membership can write visits. History survives reassignment. Earlier service details require the same linked unit, customer and plant, with no registry browsing. Plant Admins review visit evidence and same-plant serial matches. IT has global read visibility. Neither can change serials from this workflow.

## Phase 14

A Plant Admin assigns or transfers only within an authorized active plant. IT sees assignment history globally and cannot assign. My Complaints requires a live Field Engineer grant in the complaint plant and a current assignment to the session user on each server read. No directory access follows. Deactivation and removal of the relevant engineer membership require prior transfers.

## Phase 13

Plant Admins read and register in active assigned plants. They may edit contact, service address, billing, issue and remarks while NEW. Links and original snapshots are fixed. IT reads globally and may associate a pending report with an active catalog model once. Other roles lack standalone access.

## Phase 12C history

IT sees global registration links. Plant Admins must have current scope for both the contact and the registering plant. Sharing a customer or rerouting a dealer cannot extend unit access to a second plant. No historical service access is granted to other roles.

## Phase 12B.2

units.read is global for IT and scoped to the registering plant for Plant Admins. units.manage is Plant Admin only. Creation checks active plant and model, optional active customer link and dealer route. Even IT cannot change identity or ownership here. Edits by the registering plant are limited to invoice, purchase date and remarks. Out-of-scope duplicates disclose no plant or contact details.

## Phase 12B.1

APPLICATION_ADMIN has models.read and models.manage globally, including model history. An active PLANT_ADMIN membership grants models.read across the catalog only. No mutation or audit visibility follows from operational administration. All other roles lack direct catalog access.

## Phase 12A.1 — current authority

This matrix supersedes conflicting historical defaults below. An active account and current grants are required. Each plant is authorized independently. Roles held at other plants confer no additional administrative scope.

| Resource | Application Administrator (IT) | Plant Admin |
|---|---|---|
| Plants, states, zones | Global governance | Active form choices only, plants restricted to authorized IDs |
| Plant Admins | Create, maintain, assign or end grants, govern sessions and lifecycle | No administrator access, including mixed-role accounts |
| Operational staff | Oversight and governed account administration | Onboard FIELD_ENGINEER, PLANT_TEAM and BRC. Manage local grants only. Edit display name/email, change status or revoke sessions only for single-plant staff. No login ID changes. |
| Customers | Central identity, matching and corrections | Create with authorized links, edit or change status for a single linked plant. Shared profiles are read-only with separate local link management. |
| Dealers | Global oversight, audited transfers | Create, edit contacts and status for the designated plant. No transfers. |
| Audit | Global oversight | Recent activity for a visible subject and authorized plant only |

Keep one active plant role when ending staff access. Grant changes revoke sessions. Shared customer link changes retain outside links and cannot clear all links. Refer external matches to IT without browsing other plants. Non-admin employees have no directory rights. No new permissions for external dealers. IT visibility never grants workflow execution. No emergency override exists. Any future exception requires explicit authorization, a reason and an audit.

## Customer and dealer scope

Both administrators have the specific rights listed above. PLANT_ADMIN visibility is the union of active plant memberships matched against active customer links or the dealer routing plant. Scoped views exclude unrelated links and audit events. Other roles have no contact directory access. A dealer code grants no access.

## Geographic directories

Only a current global APPLICATION_ADMIN with access.manage can list, open, create, rename or change the status of states and zones. Plant membership grants no directory administration. Geographic records confer no employee access.

## Employee administration

Directory queries and changes follow the Phase 12A.1 scope above. Never trust posted actor or scope. Ordinary onboarding and grants accept only the four plant roles with an active plant. Self or global access changes are refused. Login edits, grant changes and disablement revoke existing sessions. A separate action signs an employee out on all devices. Global self-service is limited to contact and display name.

## Phase 11A

Only access.manage can administer plants. Plant Admins receive active reference options in operational forms. A direct request from an unauthorized employee returns to Home. Service calls independently deny unauthorized actors. New or edited plants never change employee roles.

## Phase 10B notification access

Only trusted server workflows may enqueue. No direct client delivery or address update endpoint exists. Provisioning requires global management or an authorized operational grant. At enqueue and delivery require the active Field Engineer grant for the active assignment plant and a usable matching email. Final assignment ownership must be checked by the future assignment module before enabling real processing. The other four roles have email storage but no implicit subscription.

## Phase 10A navigation

Home and Account are available to active scoped employees. Future destinations are proposals. Application Administrator gets governance and global reporting, Plant Admin gets plant complaints and assignments, Field Engineer gets assigned visits, Plant Team gets receipt and pickup, and BRC gets repair and dispatch. Granting global reporting never grants operational edits.

## Phase 09B.3 account view

/account displays only the authenticated employee's display name and current grants, including names of active assigned plants. A global grant displays Global. No employee identifier or role supplied by the browser controls access. Expired, revoked, disabled or unscoped identities lose protected access. The account page grants no operational permissions.

## Phase 09 implemented scope

The server policy in src/features/auth/server/policy.ts is the executable allowlist. Fixed role codes map to permission keys in code. Database membership records supply current scoped grants. No editable permission tables or client-supplied actor claims. Missing users, inactive accounts, unknown actions and missing or mismatched plant IDs are denied.

| Grant | Current policy keys |
|---|---|
| APPLICATION_ADMIN, no plant | access.manage, settings.manage, audit.read, reports.global |
| PLANT_ADMIN, matching plant | staff.manage, customers.manage, dealers.manage, audit.plant, complaints.create, complaints.assign, rtp.decide, reports.plant |
| FIELD_ENGINEER, matching plant and current assigned engineer ID | visits.record, rtp.request |
| PLANT_TEAM, matching plant | pickup.record, receipt.record, handover.record |
| BRC, matching plant | repair.record, spares.record, qc.record, dispatch.record |

Future complaint, repair and dispatch keys are policy tests only. Future commands must resolve plant, current assignment and workflow eligibility from the database before a write. Provisioning requires a live authorized session, a new unique employee, one active plant and a permitted plant role. Administrators cannot deactivate themselves or a global account through these commands. Global succession requires a separate controlled procedure. Zone filtering, historic cross-plant service access and closure permissions remain unresolved and unavailable.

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
