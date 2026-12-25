# Project progress

Last updated: 25 December 2026. This records documentation status, not implemented features.

## Completed / documented
- Original project scope v1.1 approved by GreenFuel (reported by Aman).
- SRS v1.0 drafted; latest clarification baseline now captured in REQUIREMENTS.md and DECISIONS.md.
- Latest answers: Plant Admin RTP approval, BRC final dispatch, unique product SN, SAP invoice/after-sales DC, manual channels, defined SLA bands, dealer code/QR, global Application Administrator and Plant Admin.
- Draft permissions, workflow, conceptual database, API outline, architecture, standards, test and deployment plans.
- Codex persistent instructions and documentation kit prepared.

## Current stage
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

## Next task for Codex (design only)
1. Review the draft and ten provisional recommendations with Aman, starting with plant scope and dealer routing. Confirm remaining O-01 through O-08 dependencies, form samples and workflow cardinalities before final Prisma design.
2. Continue [Windows Server discovery](DEPLOYMENT.md) in parallel. Exact versions, identity provider and production configuration remain unverified. Check official documentation and host compatibility before installation.

## Pending
All application initialization, coding, automated checks, CI, UAT and deployment. No tests run because application does not exist in this kit.

## Handoff template for each task
- Current task/requirement IDs:
- Branch/commit (verified):
- Files changed:
- Tests/checks and outcomes:
- Decisions/assumptions:
- Blockers/risks:
- Next single task:
