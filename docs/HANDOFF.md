# Handoff

For whoever continues, person or agent. Read AGENTS.md, then this file, then PROGRESS.md.

## What it is

An after-sales complaint system for GreenFuel, a battery maker. A complaint goes from registration through site visit, plant repair and delivery to closure. Four roles work on it, each at their own plant. One administrator oversees all plants, and developers see only the system. It will run at crm.sugamgreenfuel.in.

Next.js 16 App Router, React 19, strict TypeScript, Tailwind 4, Prisma 7 on PostgreSQL 17, Zod 4. One deployable application (modular monolith). Node 24 on Windows.

## Where things are

| Path | Holds |
|---|---|
| `src/app` | Thin routes, server actions and endpoints. No business rules |
| `src/features/<area>` | One folder per business area: `schemas.ts` (Zod), `service.ts` (rules and transactions), `repository.ts` (reads), `*.tsx` (screens) |
| `src/features/journey/steps.ts` | Who owns each stage and what they do next. Every screen follows it |
| `src/features/auth/server/policy.ts` | What each role may do |
| `src/features/cases/access.ts` | Which cases a person may open, and where. Used by search, bell, photos, notes and papers |
| `src/features/notifications/server/registry.ts` | Every event with its title, text, tone and audience, for bell and email |
| `src/features/system`, `src/lib/server/errors.ts` | What a developer sees: health and recorded errors |
| `src/features/auth/server/second-step.ts` | Sign-in codes of the administrator and developers |
| `src/features/tracking` | The customer's side: signed links, read-only page, rating, emails |
| `src/features/calendar`, `activity`, `print` | Read-only views over existing records |
| `next.config.ts`, `src/lib/server/limit.ts` | Security headers and limits per person |
| `src/app/api/v1`, `src/features/mobile`, `src/lib/server/api.ts` | The API of the mobile app. See MOBILE_API.md |
| `src/features/push`, `src/features/releases` | Push messages, app versions and installation links |
| `src/features/passwords` | Invitation, reset and forgot-password links |
| `src/components/ui`, `src/components/layout` | Shared building blocks, top bar, sidebar, logo |
| `src/lib` | Time (India), database, storage, email transport, request helpers |
| `prisma/migrations` | Reviewed SQL. Never edit an applied one |
| `scripts` | Local migration, tests, accounts above the plants, email worker |
| `deployment/windows` | Production templates. `grants.sql` is the one list of runtime database rights, also used locally |

## Rules that are easy to break

- After a build, look at its page list. Only /_not-found, /dealer/complaint and the icons may have the mark for static (○). Any other page there is the same for everyone.
- Every server entry point checks the session, role, plant and record again. Hiding a button is not a check.
- Every change to a case checks its `version`, runs in one Serializable transaction, and writes history in the same transaction.
- History, notes and photos are append-only. The database role cannot update or delete them, nor write `password_hash`. A new right needs a line in `grants.sql` and a reason in DATABASE.md.
- Use `plantDay`, `stamp` and the other helpers in `src/lib/time.ts` for dates. Never the server's own timezone.
- Screens say Plant repair and Repair Centre. RTP and BRC are names in code only.
- A new event needs one entry in the registry. Bell and email follow from it.
- The tracking page is public and read only. Never add a form, a name or a contact detail to it.
- A new public or costly entry point needs `limit()` before its transaction, and its path in the Nginx template if it is public.
- Files go through `src/lib/server/storage.ts` only, and are served only after an access check.

## Working locally

LOCAL_POSTGRES.md for the databases, TESTING.md for the suites. `npm run dev`, then http://127.0.0.1:3000. Test data is synthetic. Migrate greenfuel_test first, then greenfuel_dev after approval. Never reset either.

## Not decided

See the end of PROGRESS.md and UAT_FEEDBACK.md. Do not turn an open rule into code.
