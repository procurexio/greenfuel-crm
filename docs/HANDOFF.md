# GreenFuel CRM handoff

**Phase 25B** The workflow has no dead ends and the interface is task based. Apply 0019_decisions and 0020_own_password before running the app. scripts/migrate-decisions.ps1 applies both. Start with WORKFLOW.md and DESIGN_SYSTEM.md. The next action for every stage is defined in src/features/journey/steps.ts.

**[Phase 26A](PRODUCTION_RUNBOOK.md)** Phase 25 acceptance remains operator-led. Collect sanitized discovery next. Phase 26B requires separate authorization. No production operations performed.

## U25 demonstration

Use the existing U25 records in UAT.md. Do not seed again. The operator owns remaining testing. Do not restart guided walkthroughs unless requested. Unknown-serial steps 1–3 passed. Await resumption feedback. Record operator results in UAT_FEEDBACK.md. Mail stays off. No production work.

Phase 25 in progress on main. Start with USER_GUIDE.md, UAT.md and UAT_FEEDBACK.md. Review PRODUCTION_READINESS.md before any release discussion. Check git status and git log for the current revision. Preserve local AGENTS.md edits. Read AGENTS.md, PROGRESS.md, REQUIREMENTS.md, DECISIONS.md and the affected workflow and access rules first.

## Local development

Next.js App Router modular monolith with strict TypeScript, Tailwind and Prisma on PostgreSQL. Use Node 24 and npm 11. Routes live under src/app and services under src/features. Use the Windows PC, ignored local configuration and synthetic data. Never commit credentials. Test each incremental migration on greenfuel_test before separate approval for greenfuel_dev. Keep retained fixtures. Scripts prompt locally. Test and development verified through 0018_inspection. See PROGRESS.md. No production deployment.

## Delivered

- 09–11 cover controlled employee login, revocable sessions, role and plant scope, workspace, notification outbox, plant and employee administration.
- 12 covers independent geography, customers and dealers, centralized catalog and case-sensitive serialized units. Original product links remain fixed.
- 13 covers manual intake, atomic inline registration, pending identification and original snapshots.
- 14 covers versioned assignment, transfers, offboarding safeguards, scoped queues and transactional email. Worker activation remains separate.
- 15 covers sequential scheduling, attempted and completed visits, site repairs, serial observations and scoped service history. Run scripts/test-access.ps1 -Suite Visits only on the approved test fixture. See PROGRESS.md for checks and limits.
- 16 adds RTP submission from the latest recommendation, scoped /complaints/rtp review, final decisions and versioned history. Rejection permits another visit. Proposed RTP email routes remain disabled.
- 17 covers pickup, drop-off, gate verification, external GRN and BRC handover. See src/features/plant-receipts and the focused Returns suite.
- 18 adds scoped diagnosis through readiness. See src/features/repairs and scripts/test-access.ps1 -Suite Returns.
- 19 records external DCs and manual courier dispatch through pending delivery. See src/features/dispatch and the Returns suite.
- 20 adds confirmed delivery, closure, reopening and repeat registration. Verify with the Returns and Visits suites.
- 21 adds opt-in public intake and scoped verification. Check DEPLOYMENT.md before QR distribution. Test with the Portal and Assignments suites.
- 22 adds /complaints/pending, shared SLA indicators and scoped escalation notes. Check src/features/sla and scripts/test-access.ps1 -Suite Sla. Automatic escalation mail remains disabled.

- 23 adds role dashboards, Reports and scoped Excel downloads. See REPORTING.md and the focused Reports suite. No migration.

## Continue here

Review src/features/rtp, src/features/complaints/workflow.ts and src/features/field-visits. Recheck session, membership, current assignment and version in each mutation. Preserve audit, status and visit history. Plant Admins monitor their plants. IT has oversight. Engineers mention parts in remarks only. BRC owns formal part records.

See NOTIFICATIONS.md for the notification rollout. Collect private operator setup evidence and dated GreenFuel results using UAT.md. Review TESTING.md for dependency and security gates and DECISIONS.md for open policies. Open items include evidence uploads, serial adjudication, ownership changes, warranty and replacements, SLA calendars and holds. Do not infer approval from historical draft models.