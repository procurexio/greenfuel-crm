# Development roadmap

**[Phase 26A](PRODUCTION_RUNBOOK.md)** 26A preparation precedes separately authorized 26B configuration and migration. Phase 25 acceptance remains open.

## Phase 25 in progress

Collect operator results and resolve the decision checklist before final consolidated testing. Phase 26A infrastructure planning awaits review of production blockers.

## Phase 25

Use UAT.md for GreenFuel role walkthroughs, business decisions and feedback. See TESTING.md for deployment gates. No production rollout or master imports in UAT.

## Phase 24A

31 internal events implemented. Only engineer assignment and reassignment start enabled. See PROGRESS.md for acceptance and NOTIFICATIONS.md for worker operation.

## Phase 24B

Review the complete application, identify missing functionality, fix defects, review security and conduct end-to-end workflow acceptance. Include dashboard layouts, export access and workbook review. Phase 23 reporting definitions are in REPORTING.md.

## After Phase 12B.2

Review ownership evidence and history boundaries before any reassignment. Serial identity correction, transfers, replacement serial lineage, cross-plant history and warranty decisions remain separate.

## Next review after Phase 12A.1

Proposed 12B and 12C split gives IT catalog governance, global visibility and controlled identity corrections. Plant Admins register and look up authorized units and manage permitted associations. Field Engineers record observations, Plant Team verifies receipt and BRC sees permitted repair history. Decision 1 confirms IT-only catalog administration. Confirm serial normalization, editable fields, ownership transfers, history scope, warranty and replacement rules first. Future reports and exports require explicit global or scoped authorization.

## After contact administration

Confirm canonical serial rules, verified registry write permissions and history visibility before product and unit work. Confirm ownership transfers separately. Preserve the unresolved warranty rules.

## Phase 12 sequence

Verify independent geographic administration before customer and dealer work. Resolve ownership and routing before scoped writes. Follow with model and serial registration, then ownership history. Complaint operations and warranty decisions remain outside this increment.

## After Phase 11

Review master-data permissions, zone and plant relationships, notification readiness and offboarding before customer and serialized product administration. No complaint or recovery feature is implied.

## After Phase 10

Next proposal is employee administration. Confirm email requirement by role, validation and verification, changes and audit policy, plant membership boundaries and missing-address handling first. Integrate assignment ownership and enable notifications only when the workflow exists.

Phase 09B.3 covers local authentication acceptance. Review the evidence in [progress](PROGRESS.md) before separately authorizing Phase 10. Employee management, operational dashboards and complaint workflows remain outside this delivery.

Sequence only; no delivery dates or cost commitments.

1. Approved scope and latest business clarifications — recorded.
2. Update SRS/requirements and permissions baseline — current documentation kit prepared.
3. Review architecture and confirm infrastructure; resolve design-blocking decisions.
4. Detailed database ERD and data dictionary, Prisma schema design and validation plan.
5. Final API contracts, workflow state machine and role policies.
6. UI design and wireframes, validate desktop and mobile engineer/dealer.
7. Initialize repository, Next.js, TypeScript, lint/test/CI, DB/env separation, baseline build.
8. Authentication and Application Administrator / Plant Admin / scoped roles, account recovery.
9. Master records (plants/regions, customers, dealers/code/QR, models, physical units, users).
10. Complaint registration (manual and dealer intake), details, filters and assignment notifications.
11. Engineer work queue, field visit history, actual SN, unavailable/revisit, site remarks, RTP request.
12. Plant Admin RTP approval, pickup/drop-off, gate receipt, GRN and BRC handover.
13. BRC diagnosis, repair and spare parts, QC.
14. BRC DC/dispatch, courier, delivery/closure.
15. Repeat complaints, serial history, transfer robustness and audit review.
16. Central SLA, dashboards and Excel reporting.
17. Security review, integration/e2e tests, performance, data migration/backup dry run, UAT.
18. Authorized deployment to the reviewed Windows host (reported Windows 11 Pro under A-015) with verified TLS, rollback, monitoring and documentation.
19. Maintenance, controlled future changes, potential approved integrations.

Treat each module as a reviewed vertical slice; do not skip tests. Foundational auth/audit and transition checks are implemented progressively, not deferred to the end.