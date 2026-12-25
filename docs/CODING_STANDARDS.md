# Coding standards

## General
Strict TypeScript, meaningful identifiers, clear error paths. Prefer explicit types at module boundaries; avoid unjustified any, type assertions, duplicate DTOs or unbounded helpers. Use camelCase for variables/functions, PascalCase for components/types, kebab-case files, consistent DB conventions. Maintain formatter and linter configuration once project initialized. Comments explain why and non-obvious business constraints, not every line.

## Separation of responsibilities
- app route/page: navigation, layout, HTTP adaptation, loading/error boundaries.
- feature components: presentation/form interactions; no DB calls or authoritative policy decisions.
- schemas: boundary validation; separate public/internal inputs and safe outputs.
- server service: orchestration, authorization, state transitions, transaction and business rules.
- repository/data access: focused persistence queries, no UI concerns; avoid unnecessary generic repositories.
- policies: role, scope and ownership checks; reusable server-only permission checks.
- shared pure helpers: stable cross-feature rules such as SLA evaluator. Feature-local logic stays local.
- Tests mirror business behavior. Split large modules by responsibility rather than arbitrary file count; avoid overengineering and circular imports.

## Security and quality
Use current supported dependencies with lockfile; check official docs when choosing versions. Keep secrets server-side and outside Git. Validate all incoming data, SQL/ORM parameters, file uploads, exports and redirects. Rate limit public intake/auth, and protect attachments. Password hashes/session controls and recovery follow selected auth design. No logging of passwords, tokens, or unnecessary customer data. Admin accounts individually identified. Never add a shortcut that bypasses ownership or transitions.

## Review and workflow
Use scoped branches and small meaningful commits (feat, fix, test, docs, refactor). Review diffs before commit; never remove unrelated changes. Keep migration and schema in sync; test migrations against isolated DB. Run lint, format check, type check, relevant tests, and build based on actual scripts. Do not claim passed checks if unavailable. Add change notes, progress and decision record as applicable.
