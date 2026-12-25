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

## Current stage — local foundation, 25 December 2026

- Started from clean main tracking origin/main at 6a012e8. A-012 authorizes local initialization. Added src/app, shared UI and environment schema, npm manifest and lockfile, tooling configuration, candidate Prisma schema and tests. Updated README, Git exclusions, architecture, database review, decisions, changelog and this record.
- Verified Node 24.22.1 and npm 11.19.1. Resolved ESLint 9 deprecation and preset peer restrictions using ESLint 10 with the standalone Next plugin. npm ls and offline npm ci dry run passed. npm reported install-script policy warnings for Prisma and its engines. No blanket script approval added.
- npm run verify passed with PLAYWRIGHT_CHANNEL=msedge. ESLint, Prettier, strict type checking, Prisma 7.10.1 validate and format check, 7 Vitest tests, Next build and 2 Playwright checks (desktop and mobile emulation). Rechecked formatting and TypeScript after explicitly disabling allowJs. Git exclusions tested. Historical schema unchanged. No database connection, migrations, feature implementation or deployment.

## Next task
1. Review the draft and ten provisional recommendations with Aman, starting with plant scope and dealer routing. Confirm remaining O-01 through O-08 dependencies, form samples and workflow cardinalities before final Prisma design.
2. Continue [Windows Server discovery](DEPLOYMENT.md) in parallel. Confirm identity provider and production compatibility before any server installation.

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
