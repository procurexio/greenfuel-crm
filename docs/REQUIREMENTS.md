# GreenFuel CRM — requirements baseline

## Phase 25

FR-09 and FR-11 now permit inspection-only assignment when a dealer customer is verified and the serial is unknown. See WORKFLOW.md for the mandatory verification gate.

## Phase 22

0–2 completed days means Within SLA (green), 3–5 Approaching Overdue (yellow), 6–7 Overdue (red), 8+ Critical Delay (dark red). Show days and text together. Provisional age uses whole 24-hour periods from registration. No stage-specific deadlines or employee performance inferences.

## Phase 21

FR-09 accepts a dealer code or opaque QR link without employee sign-in. Unknown customers, models and serials are accepted as reported. No public merges, registry writes, automatic assignment, tracking or outbound acknowledgments.

## Phase 20

FR-25 clarification. BRC confirms physical delivery. Plant Admin reviews and closes separately. A premature closure can return to the saved site or delivery review. A new fault starts a linked complaint with independent registration and SLA.

## Phase 19

FR-23 and FR-24 cover external after-sales DC registration, verified complaint destination, manual courier preparation, confirmed dispatch and pending delivery. Dispatch leaves SLA bands and baseline unchanged. No CRM invoice or automatic tracking. Delivery confirmation and closure are deferred.

## Phase 18

FR-20 and FR-21 include immutable diagnosis, repair activities, parts waits, actual usage, repeat completions, linked QC attempts and explicit readiness. FR-27 includes scoped return and repair history. Warranty, replacement, scrap, charges, procurement, dispatch and new email triggers remain outside this implementation.

## Phase 15

The assigned Field Engineer schedules visits, records attempts and reports inspection, observed serial, findings, repairs and outcomes. Rescheduling needs a reason. Customer unavailability requires attempt remarks. Record parts only in visit remarks. Site resolution preserves repair and resolution details. A referral records the reason for plant repair.

## Phase 13

Plant Admins capture manual call, WhatsApp, email and dealer reports. Search linked customers or add one inline with shared-contact confirmation. Select a scoped serial, register a verified unit inline with an active model, or preserve a pending report without creating a unit. Unlisted models go to IT. Never fabricate serials.

## Phase 12C

Preserve initial customer and dealer references for individuals and companies. Show authorized registered units and recorded registration activity only. No current-owner inference or warranty decision.

## Phase 12B.2

Each verified physical unit has one globally unique case-sensitive serial. Use a central model and one registering plant. Allow optional linked customer and routed dealer at registration. No unverified unit registration. Do not require verified identity as a prerequisite for future complaint intake.

## Phase 12B.1

IT alone creates and maintains product models across the organization. Plant Admins receive read-only reference access including inactive history. No categories, specifications, serialized products or warranty decisions are implied.

## Phase 12A.1 — controlling organizational requirement

IT governs the application, organizational reference data and Plant Admin access. Plant Admins manage operational staff, dealer profiles and linked customers under the current [permissions matrix](PERMISSIONS.md). This takes precedence over older exclusive global administration or read-only plant defaults. Existing global reporting and oversight requirements remain. No operational bypass, impersonation or employee registration.

## Phase 12A

Customers include individuals and companies. Shared contacts are legitimate. Global administrators maintain customer records, plant links and dealers. Phase 12A.1 supersedes the original read-only policy. One dealer routes to exactly one explicitly selected active plant.

## Geographic master administration

Maintain independent states and zones with unique stable codes, editable names, status and administrative history. No real entries or assumed coverage. Preserve historical references when later adding dependent records.

## Phase 11 scope

Application Administrator manages plant master data, individual accounts, plant memberships, contact email, status and session revocation. Keep historical references. Phase 12A.1 defines delegation. Reset, mandatory email rules and complaint offboarding remain open.

## Phase 10B clarification

FR-11 requires an email notification for each assignment event to the assigned engineer. Store a validated address on the employee record for every recipient role. Preserve existing accounts without manufacturing addresses. Additional recipients and escalation rules remain unresolved. See [notifications](NOTIFICATIONS.md).

Version 2.0 — 25 December 2026. Based on approved Project Scope v1.1, SRS v1.0 and the latest GreenFuel answers relayed by Aman. This file supersedes conflicting older documents for implementation. Confirmed requirements are distinguished from proposed design details in DECISIONS.md. No price or development timeline is specified.

## Scope and users
- FR-01: Responsive Next.js web application; field engineers use mobile browsers only. Native Android/iOS apps excluded.
- FR-02: One Application Administrator oversees the entire application, sees all authorized corporate records across plants/zones, manages administrative access and global settings, and views reports/audit logs. Global visibility is not implicit authority to alter operational records.
- FR-03: Plant Admin performs operational responsibilities formerly assigned to Admin, including complaint registration, manual assignment/reassignment, RTP approval, pending complaint monitoring, plant-level reports and permitted master records.
- FR-04: Field Engineer records visits and site resolution; Plant Team handles pickup, gate receipt and BRC handover; BRC maintains repair/spare-part records, QC, and final dispatch. See PERMISSIONS.md.
- FR-05: Role-based login, individual accounts, active/inactive users, record-level permissions, audit trail and server-side checks.

## Master data and intake
- FR-06: Maintain plants, zones/states, users, customers, dealers/dealer codes, product models, individual serialized units, complaint categories, spare-part catalog, and permitted reference data. Multiple-plant readiness is proposed; actual plant/zone hierarchy must be confirmed.
- FR-07: Every physical product has one unique serial number (SN), distinct from its model. Examples: GFLP3201A26AK00001 and GFLP0201L24YR00002. Store original reported SN and field-observed SN separately; do not silently merge records when they differ. Normalize consistently without inventing a fixed format; preserve original value and enforce uniqueness of the canonical identity.
- FR-08: Plant Admin manually registers calls, WhatsApp and email. Integration/automation is future scope.
- FR-09: Dealers submit complaints using their dealer code or QR (no dedicated dealer login required by current scope). Provide a responsive submission form; validate dealer association server-side, prevent abuse, show a complaint reference after successful creation, and do not expose internal data. Public code/QR does not grant authenticated privileges. Verify dealer intake security and QR distribution rules before release.
- FR-10: Generate unique complaint ID; capture complaint date, customer/contact/address, dealer code if applicable, zone/state, product/model, reported SN, SAP invoice reference if available/applicable, source, issue and supporting attachments. Mandatory-field rules to be confirmed with sample forms.

## Assignment and field service
- FR-11: Plant Admin assigns an active engineer manually; retain assignment actor/date/time and notify assigned engineer once per assignment event. Reassignment preserves previous assignment and change reason. Former assignee loses edit rights for the transferred complaint.
- FR-12: Engineer views own assigned cases, authorized product history, relevant customer details and notifications in a mobile-friendly queue.
- FR-13: Record planned and actual visit date/time and separate visit attempts. Record actual serial number found during inspection, findings, photos/evidence and remarks.
- FR-14: Engineer records work repaired at site, parts added or replaced in remarks, and outcome. BRC owns formal spare-part records; engineer remarks do not post inventory transactions.
- FR-15: If customer unavailable, record visit attempt and remarks, set Customer Not Available, leave complaint open and allow another visit. No mandatory inspection results or observed SN when no inspection occurred.
- FR-16: Outcomes: resolved at site, customer unavailable, further visit required, on hold, waiting for approval, or RTP requested. Site resolution preserves remarks; formal closure authority/criteria are proposed in WORKFLOW.md.

## RTP, plant and BRC
- FR-17: Field Engineer requests RTP with reason; only authorized Plant Admin approves/rejects for the relevant plant. Record decision, actor, timestamp and remarks.
- FR-18: Plant Team records pickup or customer drop-off, condition, collection details, challan/reference, movement and date/time.
- FR-19: At gate/plant, verify SN and condition, record receipt date/time, verifying person, reason, evidence and GRN; record BRC handover separately.
- FR-20: BRC assigns repair technician, records diagnosis, faults, changes made, required parts, repair progress, completion and quality check result. Failed QC must return for further repair before dispatch.
- FR-21: BRC records formal spare-part entries (part, quantity, required/added/replaced, remarks, author). Field Engineer cannot add formal spare-part entries. Full stock accounting is not assumed.
- FR-22: Warranty, nonrepairable and replacement flows need business confirmation; send exceptions for Plant Admin review, not automatic closure.

## Dispatch and closure
- FR-23: BRC handles final dispatch after required QC: delivery challan number/date/details, logistics/courier, tracking reference, dispatch date and remarks. Capture delivery date and proof/acknowledgement through authorized BRC workflow, pending confirmation of final closure responsibility.
- FR-24: Invoices are generated in SAP; CRM records existing SAP invoice references only when relevant. After-sales service uses Delivery Challans, not CRM invoices. DC creation system/template/numbering, SAP integration and GRN/challan formats must be confirmed; do not implement duplicate invoice generation.
- FR-25: Record Delivered and Complaint Closed as distinct events; site resolution can close without RTP or dispatch. Reopening/cancellation/closure permissions are not finalized.

## History and reporting
- FR-26: Every repeat complaint gets a new ID/date linked to previous complaint and verified unit. Preserve old status, visits, documents and history.
- FR-27: Engineers and BRC see permitted serial-specific past complaints, repair records and visit history. Cross-plant access and customer privacy remain scoped by policy.
- FR-28: Show current and prior assignments/statuses with actors, timestamps, remarks and important record changes; no hard deletion of historical operational records by default.
- FR-29: SLA bands (whole days): 0–2 GREEN within SLA; 3–5 YELLOW approaching overdue; 6–7 RED overdue; >7 CRITICAL_RED critical delay. A centralized SLA evaluator drives UI, reports and exports. Proposed clock: overall elapsed days from registration until closure, with no reset on assignment. Calendar/business days, holidays/holds, and stage-specific alerts must be confirmed.
- FR-30: Plant Admin sees scoped dashboard; Application Administrator sees global dashboard and filters. Totals, new/pending/closed, engineer/state/zone/plant, resolved at site, RTP/pickup/receipt, repair/spares/QC, dispatch/delivery, resolution time and SLA counts. Filter monthly/date-range and export eligible rows to Excel.

## Non-functional requirements
- NFR-01: HTTPS, authentication, authorization on every server operation, validation, safe credential storage, secure attachments, auditable access/changes, protected admin accounts.
- NFR-02: Responsive mobile-first engineer UI, usable touch controls, accessible indicators with text and color, clear form errors, controlled loading states.
- NFR-03: Transactional data integrity, unique IDs/SN, backups including files, tested restoration, migration/version control and no unauthorized hard deletes.
- NFR-04: Windows Server deployment after capacity/network/security review; test and production separation, structured logs without sensitive data, monitoring and rollback.
- NFR-05: Testable modular maintainable code; no premature integrations; acceptance and regression tests for workflow, authorization and SLA.

## Not currently committed
Native apps, automated WhatsApp/email intake, SAP API connection, automatic courier tracking, full stock management, offline support, GPS, e-signature and unapproved warranty/replacement flows. New scope requires agreement and decision log update.
