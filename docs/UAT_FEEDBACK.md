# GreenFuel UAT feedback

Record one row per finding. Keep names, passwords, links, QR tokens and personal details out of Git. Use a private evidence reference and note the tested revision, date and width in remarks. Triage critical defects first, then functional defects, missing approved requirements, UI improvements, new feature requests and pending business decisions. Stop affected testing for disclosure or data loss. Reproduce with synthetic records, assign an owner, retest on the corrected build and obtain the reporting role's decision.

| Ref | Module | Reporting role | Classification | Description | Expected | Actual | Priority | Status | Resolution | Acceptance result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| U25-01 | Dealer intake | Project requester | Missing approved requirement | Serial unknown at intake | Assign for inspection after customer verification | Previously required linked unit | High | Step 4 was blocked by the first serial reading. Fixed in Phase 25B, retest pending | 0018 and scoped inspection flow, synthetic Portal passed | Pending |
| U25-02 | Interface and workflow | Project requester | UI improvement | Steps unclear for every role, several cases could not be finished | One clear next step per role | Many forms at once, blocked stages | High | Phase 25B implemented, retest pending | 0019, My work and next-step screens | Pending |

## Decisions to collect

Record each answer with reference, date, GreenFuel owner, source, exact rule, approval status and affected scenarios. Engineering proposals do not count as business approval. Unless recorded below, answers remain open.

- D1. Which plants, zones and states map together? Which masters, volumes and sample report formats are needed?
- D2. Unknown serial sequence approved by requester on behalf of GreenFuel, Phase 25 conversation, 27 Dec 2026. See DECISIONS.md. Who can correct a mismatch, approve ownership transfer or permit cross-plant service and history?
- D3. What starts warranty, how long does it last, and how are exclusions, paid repairs, unrepairable units and replacement serials handled?
- D4. Who may cancel a complaint? What evidence, signatures, BRC acknowledgment, parts master and GRN/DC generation are required? How should failed delivery, loss and redispatch work?
- D5. Which holidays and approved holds affect SLA? Who receives escalations, at what intervals? Which roles require email and which event-recipient pairs in NOTIFICATIONS.md are authorized? External delivery requires separate approval.
- D6. What recovery, initial password change, administrator MFA and retention controls are required? One-time links (25C) and an emailed code for the administrator (25E) are built, see DECISIONS.md. Is a code at every sign-in wanted for Plant Admins too?
- D7. How long are case photos kept? May anyone remove a wrong one? May the Repair Centre read all notes on a case?
- D8. Are these moments right for customer emails, and may dealers get them too? Is 60 days after closure right for the tracking link? Do the job sheet, GRN and challan need GreenFuel's own format, address, GSTIN or numbering?

## Acceptance log

| Scenario | Revision | Date | Role | Pass, fail or blocked | Evidence and remarks | Approver |
| --- | --- | --- | --- | --- | --- | --- |

Operator reported three partial passes for GF-36358A9FB1A54864 against the 9fb3ecf walkthrough baseline. No full scenario sign-off recorded.

- Step 1 passed. Plant Admin verified the customer and assigned an engineer without a serial.
- Step 2 passed. Field Engineer recorded the observation and confirmed the service block.
- Step 3 passed. Plant Admin registered and linked the observed unit with visit history intact.
- Step 4 remains unconfirmed. The operator will check resumed service independently.

## U25 local walkthrough

Setup confirmation is administrative evidence only. Six synthetic memberships verified in greenfuel_dev on 27 Dec 2026. No GreenFuel acceptance inferred. Record results against the U25 worksheet IDs. For failures add a feedback row with the expected and observed behavior, correction owner and retest outcome. Tag references with the revision and operator role. Do not include private identifiers, screenshots, QR content or credentials.
