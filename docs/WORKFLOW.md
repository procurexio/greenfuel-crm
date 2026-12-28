# Complaint workflow

## Phase 25B current workflow

Every open stage has exactly one owner and one next action. The rules live in src/features/journey/steps.ts and tests/unit/journey.test.ts fails if a stage has none.

| Stage | Owner | Next action | Other ways out |
|---|---|---|---|
| New | Plant Admin | Verify dealer customer and product, then assign | Cancel |
| Assigned, unavailable, another visit | Engineer | Schedule the visit | Cancel, transfer |
| Visit scheduled | Engineer | Record the visit | Reschedule, cancel |
| Another visit, dealer serial just read | Plant Admin | Link or register the unit | Cancel |
| Fixed on site | Plant Admin | Review and close | Another visit |
| Plant repair requested | Plant Admin | Approve or reject | |
| Approved, pickup, drop-off, in transit | Plant Team | Plan, collect, receive | Failed pickup, new plan, cancel before collection |
| Received | Plant Team | GRN, then handover | Serial check by Plant Admin first when it differs |
| Repair Centre stages | Repair Centre | Diagnose, repair, quality check, mark ready | Wait for parts, rework, ask for a decision |
| Waiting for decision | Plant Admin | Repair, return without repair, or settle | |
| Ready, dispatched | Repair Centre | Challan, courier, dispatch, confirm delivery | Delivery problem. Plant Admin can settle a lost shipment |
| Delivered | Plant Admin | Review and close | |
| Closed | Plant Admin | None | Reopen to the earlier stage, register a repeat |

Identity must be settled before handover to the Repair Centre and before closure. See DECISIONS.md.

At every open stage, everyone who can open the case and works on it can add photos and notes. Engineers add the fault and serial plate, the Plant Team the arrival, the Repair Centre the fault and the finished repair, the Plant Admin any kind. Closed cases are read-only.

## The customer's side

The customer or dealer follows the case on a read-only page (features/tracking/schemas.ts holds the wording). After a normal closure they can rate it once, through a link of its own. Cancelled and settled cases have no rating. Both links stop 60 days after closure.

## People

Signing in: login ID or email, then the password. The administrator and developers then type the code from their email. Five wrong codes, ten minutes or a changed password end the attempt.

1. An administrator adds an employee with name, login ID, email, role and plant. No password.
2. The employee opens the invitation, chooses a password and signs in.
3. A forgotten password is reset the same way, from the sign-in page or by the administrator.

## Phase 25 dealer inspection

GreenFuel approval relayed by the requester on 27 December 2026 supersedes the earlier blanket pre-assignment unit requirement. Only public complaints with no reported serial qualify. After customer verification, the scoped Plant Admin may assign an inspection. Unavailable attempts and reassignment remain allowed. The engineer records the physical serial on an inspected FOLLOW_UP visit without repair or resolution. Further visits and RTP wait for scoped Plant Admin linkage or registration matching the exact case-sensitive observation. Preserve the original submission. Known serials still require linkage before assignment.

## Phase 22

Pending Complaints sorts open cases oldest first. Counts follow all filters. Total SLA continues through transfers, unavailable customers, waits, dispatch and delivery. Closure freezes the snapshot. Reopening counts the entire interval including closed time. Repeats start at their own registration. Stage days follow the current contiguous status, with verification and GRN milestones where available. Review complaint details and linked return history for underlying evidence.

## Phase 21

In Dealers open a routed dealer and enable public intake. Generate a QR, then view it to download SVG or copy the link. Rotation invalidates the previous QR. Submit by code or QR at /dealer/complaint. The server creates an unassigned Dealer complaint with original reported values and starts SLA at registration.

In Complaints filter dealer submissions, pending customer, pending product, catalog requests or unassigned cases. Search by dealer name or code. Plant Admin verifies the customer by code or explicitly creates a separate customer. Link an authorized serial or register a physical unit against an approved model. Send missing model details to the IT catalog queue. Only then assign using the existing engineer notification workflow.

## Phase 20

BRC confirms actual delivery from a dispatched record with a source and a date between dispatch and today. Recipient, acknowledgment and remarks are optional. No estimate triggers a transition.

Pending closure requires linked identity without unresolved serial observations. Site review checks the latest successful visit, matched serial, findings and resolution without active RTP. Plant review checks approved RTP, gate verification, GRN, handover, latest completion and QC, dispatch and delivery. A Plant Admin supplies reason and remarks. Reopening requires a reason and restores only the saved review stage. Repeat registration revalidates masters and starts NEW with no copied work.

## Phase 19

From BRC Incoming, filter Ready for dispatch, Pending Delivery Challan, registered DCs, prepared dispatches or Dispatched / Pending delivery. Verify the complaint destination, record the external DC, then prepare the courier booking. Both steps keep the case ready. Confirm physical release with serial and plant-local time. The service rechecks receipt, handover, identity, the most recent completion, linked QC pass and readiness at each step. Dispatch keeps the complaint open and aging from registration. Expected delivery is informational.

## Phase 18

BRC starts diagnosis after verified gate receipt, GRN and handover. Record findings, start a repair cycle, then log work and actual consumption. Waiting requests record estimates and delay reasons. Resume before continuing. Waiting leaves complaint age running.

Completion confirms whether this cycle has part entries and moves to QC pending. Failure needs a reason and a new repair cycle. Starting work after a pass also requires fresh completion and QC. Readiness is a separate signed action after the latest pass. Administrative review blocks progression pending policy. Neither path dispatches or closes the complaint.

## Phase 17

An approved RTP starts one return. Schedule pickup or customer drop-off. Rescheduling preserves the mode and previous attempts. Pickup needs a date and a successful collection before gate entry. A failed attempt leaves pickup pending. Drop-off may omit the expected date. The confirmed gate entry records actual arrival for either mode.

Compare the observed serial with reported, registered, field and pickup evidence. Record missing serials with an explanation. Keep discrepancies pending without changing the registry. Record an external GRN for one received unit. Only a verified match and GRN permit handover to an eligible BRC employee. Handover does not close the complaint.

## Phase 16

RTP_RECOMMENDED → RTP_PENDING on submission. A reviewed decision moves the complaint to RTP_APPROVED or, with a rejection reason, FOLLOW_UP. The latter permits another visit. Transfers retain the current state. No automatic closure, SLA restart, serial correction, collection or receipt.

## Phase 15

ASSIGNED, CUSTOMER_UNAVAILABLE and FOLLOW_UP allow scheduling. VISIT_SCHEDULED permits a reasoned reschedule or one report. Each report consumes the pending appointment. Further Visit Required suggests the recorded follow-up date for the next schedule. Customer Not Available leaves the complaint open. RESOLVED_SITE awaits closure policy. RTP_RECOMMENDED awaits Phase 16. Reassignments preserve visit status, pending appointment and registration-based age.

## Phase 14

Filter Unassigned, open the complaint and confirm an eligible engineer. Workload counts current assignments at this plant. NEW becomes ASSIGNED. Reassignment requires another engineer and a reason. It ends the previous row, records another ASSIGNED event and preserves the reference and registration clock. Use the outstanding complaint links on Employees to transfer work individually before offboarding. No automatic transfers or visits.

## Phase 13

Select an authorized plant and customer or add the customer inline. Find a registered serial, register a new unit, or choose pending identification. Saving commits all new records with NEW, status history and audit. Filter by Pending model for IT review. After association, serial verification remains pending. A repeat gets its own reference. No assignment or closure transitions yet.

## Registration history and handoff

Check the registered units on the authorized customer or dealer record. Open a unit for its initial associations and audit sequence. Preserve any disputed association for governed review.

## Register a verified unit

Check the physical serial and choose the registering plant and active model. Enter optional references, then confirm the irreversible identity choices. A duplicate requires IT review through the existing channel. Do not assign another serial to work around it. No automatic correction or transfer.

## Missing product model

The Plant Admin checks the catalog including inactive results. Send the missing code, model name and supporting reference to IT through the existing authorized channel. IT verifies uniqueness and either corrects descriptive fields, restores availability or creates a model. Never substitute an unrelated model. No request queue or automatic alerts.

## Operational ownership

Plant Admins own local onboarding and service administration. Route shared corrections and out-of-scope customer matches to IT for verification and an audited edit or association. Existing complaint ownership must survive dealer rerouting. Future complaint registration, assignments, RTP decisions, SLA monitoring and policy-dependent closure belong to the Plant Admin. Engineers perform assigned visits, Plant Team handles receipt and BRC handles repair. No operational workflow launched here.

Proposed transition specification; confirmed owners: Plant Admin approves RTP, BRC dispatches and maintains formal spare parts. All transitions must run through a server service with validation, role/scope checks and audit events. Do not expose unrestricted status dropdowns.

## Main lifecycle

```mermaid
flowchart TD
  A[Manual intake / dealer code or QR] --> B[New complaint]
  B --> C[Plant Admin assigns engineer]
  C --> D[Visit scheduled]
  D --> E{Visit outcome}
  E -->|Customer unavailable| F[Customer Not Available]
  F --> D
  E -->|Further visit| D
  E -->|Resolved| G[Resolved at Site]
  G --> H[Complaint Closed]
  E -->|RTP request| I[Approval Pending]
  I --> J{Plant Admin approval}
  J -->|Rejected| K[Further review / visit]
  K --> D
  J -->|Approved| L[Pickup or customer drop-off]
  L --> M[Gate / plant receipt and GRN]
  M --> N[BRC handover]
  N --> O[Diagnosis and repair]
  O -->|Waiting for spares| P[Waiting for Spare Parts]
  P --> O
  O --> Q{QC passed?}
  Q -->|No| O
  Q -->|Yes| R[Ready for Dispatch]
  R --> S[BRC dispatch with DC]
  S --> T[Delivered]
  T --> H
```

## Proposed transitions

| From | To | Owner | Required evidence/guard |
|---|---|---|---|
| New Complaint | Assigned | Plant Admin | active scoped engineer, assignment event |
| Assigned | Visit Scheduled | Engineer | planned date/time |
| Visit Scheduled | Visit Completed | Engineer | actual visit, observed SN, findings where inspected |
| Visit Scheduled/Completed | Customer Not Available | Engineer | attempted visit, remarks; no inspection evidence required |
| Visit Completed | Further Visit Required / On Hold | Engineer | reason, follow-up if known |
| Customer Not Available / Further Visit Required / On Hold | Visit Scheduled | Engineer | new visit record |
| Visit Completed | Resolved at Site | Engineer | repair remarks, part details if any |
| Visit Completed | Approval Pending | Engineer | RTP reason and evidence |
| Approval Pending | RTP Approved / Further Visit Required | Plant Admin | decision, reason, actor, timestamp |
| RTP Approved | Pickup Pending | Plant Team | collection mode/details |
| Pickup Pending | Picked Up or Received at Plant (drop-off) | Plant Team | pickup/drop-off evidence |
| Picked Up | Received at Plant | Plant Team | SN/condition verification, receipt and GRN |
| Received at Plant | Handover to Repair Centre | Plant Team | handover details |
| Handover to Repair Centre | Under Diagnosis | BRC | technician, inspection |
| Under Diagnosis | Under Repair / Waiting for Spare Parts | BRC | diagnosis, work or required parts |
| Waiting for Spare Parts | Under Repair | BRC | availability/remarks |
| Under Repair | Repair Completed | BRC | work completed, formal parts, date |
| Repair Completed | QC Passed / Under Repair | BRC | QC results, failed QC remarks |
| QC Passed | Ready for Dispatch | BRC | repair/dispatch readiness |
| Ready for Dispatch | Dispatched | BRC | approved QC, DC, courier, date |
| Dispatched | Delivered | BRC (proposed) | delivered date, acknowledgement/proof |
| Delivered / Resolved at Site | Complaint Closed | Plant Admin (proposed) | closure criteria/remarks |
| Closed | Reopen / repeat | pending approval | repeat creates new complaint ID |

State codes should be consistent across API and database, human labels presented in UI. Transition event writes current state and immutable history in one transaction; reject stale concurrent updates. A repeat case is not a status change. Reassignment is an assignment event, not a new complaint or SLA reset.

## SLA
Bands are confirmed: 0–2 green, 3–5 yellow, 6–7 red, 8+ critical red. Proposed elapsed whole days = floor((end - registeredAt) / 24 hours), end = closedAt or current time. Preserve independent stage age for reporting. Clock, hold/holiday and reopen treatment remain open (D-006/A-005/O-01). Test boundaries at 2/3, 5/6, 7/8 days. Use labels and contrast, not color alone.

## Special cases
- Customer unavailable must not close complaint. Multiple visits are separate records.
- Serial mismatch stays visible for authorized review; never overwrite original report or link unverified unit silently.
- Site repairs can close without RTP, GRN, QC or DC; engineer writes parts in remarks only.
- Only BRC formal spare parts and BRC dispatch. No dispatch before required QC passes.
- Unrepairable/warranty/replacement and cancellation/reopen flows awaiting policy; escalate rather than fabricate a transition.
