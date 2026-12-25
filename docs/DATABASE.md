# Database design — conceptual proposal

Status: preliminary relational model, NOT an implemented or approved Prisma schema. Confirm identity, scope, DC and workflow questions before schema migrations. PostgreSQL is preferred under A-001, pending host verification. Use UUID/internal primary keys where suitable, separate public complaint references, unique canonical SN, explicit foreign keys, indexes, UTC timestamps, transaction-safe transitions and migration versioning.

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

## Proposed entities

| Entity | Important fields and relations |
|---|---|
| Plant | id, code, name, active |
| Zone / State | id, code/name; plant-to-region mapping to confirm |
| User | id, name, login identifier, password hash or identity reference, active |
| Role / Membership | userId, role, plantId or global scope; enforce allowed combinations |
| Customer | id, name, contact and address data (privacy scoped) |
| Dealer | id, unique code, name, active, routing plant/zone |
| DealerIntakeToken | dealerId, hashed opaque token, active, optional expiration, audit |
| ProductModel | id, code/model, name, active |
| ProductUnit | id, modelId, serialNumberCanonical UNIQUE, serialNumberDisplay, customer/ownership relation as agreed |
| Complaint | id, unique complaintNo, plantId, customerId, dealerId nullable, model/unitId nullable for unverified intake, reportedSN, source, issue, status, registeredAt, closedAt, previousComplaintId nullable, version |
| ComplaintAssignment | complaintId, engineerId, assignedBy, assignedAt, endedAt, reason; one current assignee |
| FieldVisit | complaintId, engineerId, scheduledAt, visitedAt, outcome, observedSN nullable, findings, remarks, repairsPerformed/partsRemarks, evidence |
| RTPRequest | complaintId, requestedBy/time, reason, decision, approved/rejectedBy/time, remarks |
| Pickup | complaintId, mode, condition, courier/pickup details, date, challan reference |
| PlantReceipt | complaintId, receivedAt, verifyingUserId, observedSN, condition, reason, GRN reference, handoverAt/by |
| RepairJob | complaintId, technicianId, diagnosis, repair notes/status, completionAt |
| SparePart | id, unique code, description, active |
| RepairPart | repairJobId, sparePartId, quantity, action, remarks, recordedBy/time |
| QualityCheck | repairJobId, result, checkedBy/time, remarks (allow multiple checks) |
| Dispatch | complaintId, DC number/reference, date, courier, tracking number, dispatchedBy |
| Delivery | dispatchId, deliveredAt, acknowledgement, remarks, recordedBy |
| Document/Attachment | type, related complaint/event, private storage key, mime/size, uploader, createdAt; explicit relation and access checks |
| ComplaintStatusEvent | complaintId, fromStatus, toStatus, actorId, time, remarks |
| Notification | userId, complaintId, eventId, dedupeKey, createdAt, readAt |
| AuditEvent | actorId or public intake actor, action, entity, recordId, timestamp, safe change summary |
| SLA configuration | approved thresholds and clock policy, if configurable; immutable version where needed |

## Core invariants
- Product model is not physical product. ProductUnit has unique canonical SN; store reported and observed serials separately and review discrepancies. A complaint may be pending identity verification; confirm policy before migration. Do not generate fake SN.
- One complaint per complaint ID, many complaints per product unit, many visits/assignments/status events per complaint. Repeat creates separate complaint and previousComplaintId relation. Never delete history when moving between stages.
- Role membership and plant constraints enforced in policy and DB where possible. Prevent cross-plant ID misuse. Global App Admin is separate from scoped role.
- Prevent duplicate current assignments, duplicate complaintNo and duplicate notification dedupeKey; use transactional updates and optimistic concurrency for workflow.
- Formal RepairPart changes only BRC, not FieldVisit remarks.
- Dispatch requires valid repair/QC; DC identifier uniqueness scope and format TBD; SAP invoice reference is externally issued, not locally generated.
- Closed dates and event dates validated; SLA age derived, not stale stored color. Index complaint plant/status/registeredAt, engineer assignment, SN, related records, event timestamps. Avoid excessive indexes until evaluated.

## ERD (conceptual)
```mermaid
erDiagram
    PLANT ||--o{ COMPLAINT : owns
    CUSTOMER ||--o{ COMPLAINT : reports
    DEALER o|--o{ COMPLAINT : submits
    PRODUCT_MODEL ||--o{ PRODUCT_UNIT : defines
    PRODUCT_UNIT o|--o{ COMPLAINT : identified_by
    COMPLAINT ||--o{ ASSIGNMENT : history
    COMPLAINT ||--o{ FIELD_VISIT : attempts
    COMPLAINT ||--o{ RTP_REQUEST : requests
    COMPLAINT ||--o{ PLANT_RECEIPT : receipts
    COMPLAINT ||--o{ REPAIR_JOB : repairs
    REPAIR_JOB ||--o{ REPAIR_PART : records
    REPAIR_JOB ||--o{ QUALITY_CHECK : checks
    COMPLAINT ||--o{ DISPATCH : shipments
    DISPATCH ||--o{ DELIVERY : delivery
    COMPLAINT ||--o{ STATUS_EVENT : audit
```
Cardinalities for multiple pickup/dispatch/repair cycles and plant membership must be confirmed. Prepare field-level ERD and validated Prisma schema next, not by treating this outline as final.
