# GreenFuel CRM — agent instructions

## Read before changing anything
Read this file, docs/HANDOFF.md (map of the code and the rules that are easy to break), docs/PROGRESS.md, docs/REQUIREMENTS.md and docs/DECISIONS.md. Read the relevant architecture, database, permissions, workflow, API, testing and coding standards documents before touching a module. Inspect the actual Git working tree and installed dependencies; never assume a previous chat reflects the repository.

## Product baseline
GreenFuel CRM is a responsive Next.js web application for after-sales complaint handling. Field engineers use mobile browsers. Native apps are out of scope. The authoritative implementation baseline is docs/REQUIREMENTS.md and confirmed entries in docs/DECISIONS.md; older scope/SRS documents are historical. If documents conflict or a requirement is unclear, stop the affected design decision and ask Aman. Do not invent approvals, business rules, or integration commitments.

## How to work
- Work on one agreed deliverable or small vertical feature at a time. Start by explaining the plan and impacted files. Check existing code and preserve unrelated changes.
- Use strict TypeScript, clear business names, explicit boundaries and feature-based modular organization. Keep HTTP handlers thin; business logic belongs in server services, database access in data access functions, authorization in server policies, and validation in schemas. Avoid duplicating code or wrapping trivial code in unnecessary abstractions.
- No database or secrets in client bundles; use server-only modules. Enforce authorization and record scope on every server entry point, including exports, files and server actions. Deny by default; a UI hide is not authorization.
- Maintain transactional integrity for complaint status changes, assignments, repair/dispatch events and audit history. Use migrations; never silently reset or destructively migrate a database. Do not deploy to production without explicit approval and verified backups.
- Validate input (including public dealer intake), preserve history, avoid exposing personal data, and never hardcode credentials. Use synthetic test data. Keep dependencies justified, versions locked, and .env files out of Git.
- Prefer simple, readable, testable code. Only create files when responsibilities warrant them; split large files by purpose, not an arbitrary line count. No placeholder TODO implementations presented as complete.
- Run formatting/lint, type checking, relevant tests and production build using the repository's actual scripts. If a command is unavailable, report it explicitly. Add positive and negative authorization tests, workflow exception tests and regression tests.
- Do not add features beyond approved scope, overwrite user edits, commit, push, install globally, or execute production operations without authorization.

## Environment and deployment
Develop and test on the local Windows PC only. Use greenfuel_test for authorized database tests before separately approved greenfuel_dev migrations. Keep production secrets out of local processes. Production uses isolated supervised Next.js behind Nginx with win-acme and PostgreSQL. Follow docs/DEPLOYMENT.md and obtain explicit authorization before any host changes.

## Conventions in this codebase
- `src/app` stays thin. Rules live in `src/features/<area>/service.ts`, reads in `repository.ts`, input in `schemas.ts`. Reuse `src/components/ui` before adding a component.
- `src/features/journey/steps.ts` decides who acts next. A new stage or exception starts there, and its test fails when a stage has no owner.
- `src/features/cases/access.ts` decides which cases a person may open. Use it for anything new that shows case data.
- One entry in `src/features/notifications/server/registry.ts` defines an event for the bell and the email.
- `deployment/windows/grants.sql` is the only list of runtime database rights. History, notes and photo records stay append-only and `password_hash` stays unwritable.
- One person has one role and one email. The Application Administrator and developers are created and changed only by scripts/accounts.mts. Never add a way to do it in the CRM, and never give them a session without the code (`beginSignIn`).
- A new record opens in `Modal` with a `Wizard`. Unhandled errors in an action go to `report()` from `src/lib/server/errors.ts`.
- Employees choose their own password from a one-time link. Never add a way for someone else to type or see it.
- `/track` is public and read only: no forms, server actions or personal data. Rating has its own signed link.
- Security headers live in `next.config.ts`. New costly or public entry points call `limit()` from `src/lib/server/limit.ts`. Every list is paged: `Pager` when the server reads each page, `Paged` when the rows are already on the page. Read one row more than the page to know whether there is a next one, and always sort by a unique column last.
- A new audit action gets a sentence in `src/features/activity/schemas.ts`.
- Files go through `src/lib/server/storage.ts`. Dates go through `src/lib/time.ts` (India time).
- Words on screen are plain: Plant repair, Repair Centre, case. Keep RTP and BRC for code.
- New migration: add the folder, update the pinned name and count in `deployment/windows/{migrate.ps1,grants.sql}`, `scripts/{production-target,production-accounts}.mts` and their test. `scripts/migrate-local.ps1` needs no change.

## Commands
`npm run dev`, `npm run verify` (format, lint, types, unit tests, build), `scripts/migrate-local.ps1 -Stage test|development -Operation Migrate|Verify`, `scripts/test-access.ps1 -Suite <name>`. The scripts ask for passwords and are run by the operator, not by an agent.

## End of each task
Summarize changes and affected files, assumptions/decisions, verification commands and outcomes, risks and next task. Update docs/PROGRESS.md with status, current branch/commit if known, tests and next action; update relevant docs/DECISIONS.md, WORKFLOW.md, PERMISSIONS.md, API.md, DATABASE.md or CHANGELOG.md when behavior changes. Mark unimplemented design proposals honestly. Do not mark a feature complete solely because code exists.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
