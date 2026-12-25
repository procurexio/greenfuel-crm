# Project progress

Last updated: 25 December 2026. This records documentation status, not implemented features.

## Completed / documented
- Original project scope v1.1 approved by GreenFuel (reported by Aman).
- SRS v1.0 drafted; latest clarification baseline now captured in REQUIREMENTS.md and DECISIONS.md.
- Latest answers: Plant Admin RTP approval, BRC final dispatch, unique product SN, SAP invoice/after-sales DC, manual channels, defined SLA bands, dealer code/QR, global Application Administrator and Plant Admin.
- Draft permissions, workflow, conceptual database, API outline, architecture, standards, test and deployment plans.
- Codex persistent instructions and documentation kit prepared.

## Architecture review history
System design. Aman approved A-001 on 25 December 2026 following the initial documentation review. The modular monolith and feature boundaries are documented. The preferred stack remains subject to compatibility checks, including Auth.js. No business rules changed.

- Verified branch `main` tracking `origin/main` at `099c490` with a clean starting tree. Git is now initialized, superseding the earlier inventory.
- Updated README.md, .gitignore and docs/ARCHITECTURE.md, DECISIONS.md, DATABASE.md, DEPLOYMENT.md and PROGRESS.md. Added module ownership, schema questions and a Windows Server discovery checklist.
- Passed `git diff --check`, representative `git check-ignore` cases and local Markdown link checks. No package manifest, lockfile or installed project dependencies. Formatting, lint, type checking, tests and build scripts unavailable.

## Preliminary database review — 25 December 2026

- Verified clean starting tree on `main` tracking `origin/main` at `2fa3daf`. The earlier commit above records the previous review.
- Updated [DATABASE.md](DATABASE.md) with 33 proposed relations, seven domain diagrams, a field dictionary, keys, scope, indexes, transaction rules and test cases. [DECISIONS.md](DECISIONS.md) records ten recommendations, 0/10 confirmed. Updated this handoff. No Prisma schema, installation, migrations or feature work.
- Passed static dictionary and diagram checks for FK targets and 52 depicted relationships, local Markdown links and `git diff --check`. Diagrams have not been rendered. No database execution or application checks. No package manifest, installed project dependencies or scripts for formatting, lint, type checks, tests or build.

## Prisma design review — 25 December 2026

- Started on main at 2fa3daf with the prior preliminary database documentation still uncommitted. Preserved it in this review. A-011 accepts the relational baseline only.
- Added [greenfuel.draft.prisma](greenfuel.draft.prisma) and updated DATABASE.md, DECISIONS.md, CHANGELOG.md and this handoff. Reviewed normalization, access, SQL-only constraints, concurrent changes and authentication dependencies.
- Static checks matched 257 scalar columns across 33 models to the dictionary, paired 77 named relations, checked index field references and 52 diagram edges, counted 12 enums and checked local links and Git whitespace. Prisma CLI unavailable. No Prisma validation, diagram rendering, migration, database connection, dependency installation or runtime testing. Repository application scripts remain unavailable.

## Local foundation history, 25 December 2026

- Started from clean main tracking origin/main at 6a012e8. A-012 authorizes local initialization. Added src/app, shared UI and environment schema, npm manifest and lockfile, tooling configuration, candidate Prisma schema and tests. Updated README, Git exclusions, architecture, database review, decisions, changelog and this record.
- Verified Node 24.22.1 and npm 11.19.1. Resolved ESLint 9 deprecation and preset peer restrictions using ESLint 10 with the standalone Next plugin. npm ls and offline npm ci dry run passed. npm reported install-script policy warnings for Prisma and its engines. No blanket script approval added.
- npm run verify passed with PLAYWRIGHT_CHANNEL=msedge. ESLint, Prettier, strict type checking, Prisma 7.10.1 validate and format check, 7 Vitest tests, Next build and 2 Playwright checks (desktop and mobile emulation). Rechecked formatting and TypeScript after explicitly disabling allowJs. Git exclusions tested. Historical schema unchanged. No database connection, migrations, feature implementation or deployment.

## Phase 09 history, 25 December 2026

- Started on main at 42ca9e5 with a pre-existing AGENTS.md change excluded from the task. Updated employee authentication, RBAC, server database access, local environment and npm configuration, Prisma schema, review SQL, tests and related docs. See A-013.
- No local PostgreSQL service, PATH tools, standard Windows installation or port 5432 listener detected. See [setup and pending tests](LOCAL_POSTGRES.md). No installation of PostgreSQL, database connection, migration, bootstrap or deployment.
- npm run verify passed including lint, formatting, strict types, Prisma generation/validation/format, production-mode build and 2 Edge smoke cases (desktop and mobile emulation with no credentials). The initial 31 unit tests passed. After adding mocked service cases, reran lint, format check, tsc and Vitest successfully with 36 tests across 4 files. The offline diff generated SQL only. No database behavior verified.

## Current stage — Phase 09B, 25 December 2026

- Started on main at 48347c4. Preserved the pre-existing AGENTS.md edits. Added A-014, isolated environment schemas and examples, guarded local migration configuration, first administrator CLI and opt-in database tests. Updated the Windows runbook and added an inert Nginx include.
- Local inventory found no PostgreSQL service, standard install, registered installation, CLI tools or 5432 listener. No PostgreSQL installation, provisioning, migration, live authentication, server access, Nginx check, certificate operation or deployment occurred.
- Corrected environment typing and Prisma formatting during verification. npm run verify passed with Edge, including lint, formatting, strict TypeScript, Prisma generation/validation/format, 47 unit cases, production-mode build and 2 browser smoke cases. npm ls passed. Offline Prisma diff matched the base 8 tables and 9 FKs. Missing-target bootstrap and database test commands refused to start as expected. These negative checks did not exercise PostgreSQL. Added an owner-only global grant guard to the unexecuted custom SQL.

## Next task
1. Obtain approval for [local PostgreSQL installation and provisioning](LOCAL_POSTGRES.md). Review 0001 and authorize test migration separately. Complete real database and browser authentication tests before seeking development migration approval.
2. Keep Windows discovery separate. Confirm shared host bindings, capacity and Nginx Windows limitations before releasing anything.

## Pending
Final schema approval, database provisioning, migrations, business features, authorization and integration tests, CI, UAT and deployment remain pending.

## Handoff template for each task
- Current task/requirement IDs:
- Branch/commit (verified):
- Files changed:
- Tests/checks and outcomes:
- Decisions/assumptions:
- Blockers/risks:
- Next single task:
