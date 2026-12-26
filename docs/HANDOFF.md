# GreenFuel CRM handoff

Phase 15 on main. Check git status and git log for the current revision. Preserve local AGENTS.md edits. Read AGENTS.md, PROGRESS.md, REQUIREMENTS.md, DECISIONS.md and the affected workflow and access rules first.

## Local development

Next.js App Router modular monolith with strict TypeScript, Tailwind and Prisma on PostgreSQL. Use Node 24 and npm 11. Routes live under src/app and services under src/features. Use the Windows PC, ignored local configuration and synthetic data. Never commit credentials. Test each incremental migration on greenfuel_test before separate approval for greenfuel_dev. Keep retained fixtures. Scripts prompt locally. Both databases are verified through 0009_field_visits. No production deployment.

## Delivered

- 09–11 cover controlled employee login, revocable sessions, role and plant scope, workspace, notification outbox, plant and employee administration.
- 12 covers independent geography, customers and dealers, centralized catalog and case-sensitive serialized units. Original product links remain fixed.
- 13 covers manual intake, atomic inline registration, pending identification and original snapshots.
- 14 covers versioned assignment, transfers, offboarding safeguards, scoped queues and transactional email. Worker activation remains separate.
- 15 covers sequential scheduling, attempted and completed visits, site repairs, serial observations and scoped service history. Run scripts/test-access.ps1 -Suite Visits only on the approved test fixture. See PROGRESS.md for checks and limits.

## Continue here

Review src/features/complaints/workflow.ts, assignments/queue.ts and field-visits under src/features. Recheck session, membership, current assignment and version in each mutation. Preserve audit, status and visit history. Plant Admins monitor their plants. IT has oversight. Engineers mention parts in remarks only. BRC owns formal part records.

Next is Phase 16 — RTP Request and Plant Administrator Approval. RTP_RECOMMENDED records a reason only. Confirm request, approval, rejection and retry rules before implementation. Open items include evidence uploads, serial adjudication, ownership changes, warranty and replacements, closure and reopening, SLA calendars and holds. Do not infer approval from historical draft models.
