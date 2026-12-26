# GreenFuel CRM

## Registration history

Open a customer or dealer to see authorized initial registrations. Follow a serial to see its registered plant and history. These associations do not establish current ownership. See the [Phase 13 design handoff](docs/PHASE_13_HANDOFF.md).

## Product Units

Plant Admins register verified units against an active model and authorized plant. Check capitalization and leading zeros before confirming. Customer reference, dealer code and purchase information are optional. IT has global read-only access.

## Product Models

Open [Product Models](http://127.0.0.1:3000/administration/models) after migration 0005. IT maintains one catalog across all plants. Plant Admins can search and view details. Send missing model codes and names to IT through the existing internal channel.

## Who manages what

The Application Administrator is IT. Use Employees to onboard a Plant Admin and assign active plants. Plant Admins use Employees, Customers and Dealers for daily operations. For cross-plant matches or shared corrections, provide a reference through the existing authorized IT channel. See [current permissions](docs/PERMISSIONS.md).

The Customers and Dealers directories require migration 0004 and its runtime grants. Select linked plants when a customer should be visible to Plant Admins. A dealer must have one routing plant. Plant Admins manage operational staff and contacts at their authorized plants. IT manages Plant Admin accounts, shared corrections and dealer transfers.

Global administrators can maintain [Zones](http://127.0.0.1:3000/administration/zones) and [States](http://127.0.0.1:3000/administration/states) after the geographic audit migration and runtime grants. Verify codes before saving. They remain fixed.

Phase 11B adds the Application Administrator's [employee directory](http://127.0.0.1:3000/administration/employees). Create an active plant before onboarding. Use individual credentials and never share development secrets.

Phase 11A adds [Plant administration](http://127.0.0.1:3000/administration/plants) for the Application Administrator. Use the private local environment and the approved runtime grants.

Phase 10B adds employee email storage and the [notification outbox](docs/NOTIFICATIONS.md). Mail is disabled by default. Follow the isolated operator procedures before any test or delivery.

Phase 10A replaces the previous landing redirect. Sign-in opens the protected Home at `/`. `/account` displays the employee's current grants. Both routes support sign-out.

Responsive complaint management and product repair workflow for GreenFuel. Field engineers access the web application through mobile browsers. The future shared host is reported to run Windows 11 Pro. Production suitability and database TLS remain open.

## Current stage
Phase 09B.3 uses PostgreSQL-backed employee sign-in. Both local databases have the [first migration](prisma/migrations/0001_employee_access/migration.sql). Run `npm run dev` and open [sign-in](http://127.0.0.1:3000/login). The protected /account page displays your active roles and offers sign-out. No default account, public registration, complaint features or deployment. See [desktop](docs/login-desktop.png) and [mobile](docs/login-mobile.png).

## Start here
1. Read [AGENTS.md](AGENTS.md) and [requirements](docs/REQUIREMENTS.md).
2. Read [progress](docs/PROGRESS.md), [decisions](docs/DECISIONS.md) and [roadmap](docs/ROADMAP.md).
3. Review the [permissions](docs/PERMISSIONS.md), [workflow](docs/WORKFLOW.md), [architecture](docs/ARCHITECTURE.md), [database](docs/DATABASE.md) and [API](docs/API.md).
4. Follow [coding standards](docs/CODING_STANDARDS.md), [design system](docs/DESIGN_SYSTEM.md), [testing](docs/TESTING.md) and [deployment](docs/DEPLOYMENT.md).

## Stack
See the [architecture](docs/ARCHITECTURE.md), [local compatibility decisions](docs/DECISIONS.md) and [read-only host checklist](docs/DEPLOYMENT.md).

## Using Codex
Open this repository in Codex. Start a new task by asking it to read AGENTS.md and docs/PROGRESS.md, inspect the repository, and complete only the next agreed task. Keep all business decisions in Git. Review diffs and verification before approving any commit. Do not upload real customer records or production credentials into chat.

## Local setup
Use Node 24 (.nvmrc) and npm 11. From the repository root run

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:3000 or /login. Leave database variables unset for the unconfigured shell. See [local PostgreSQL setup](docs/LOCAL_POSTGRES.md) for isolated development and test roles, environment rules and pending approvals. Never supply production values. Use `npm run prisma:generate` after installation for IDE types. Development, type checking and builds generate the local client automatically.

## Environment selection

Use [.env.example](.env.example) locally. CRM_ENV defaults to development even for a local production-mode build. Development uses DATABASE_URL with greenfuel_dev_app on greenfuel_dev. Tests use TEST_DATABASE_URL with greenfuel_test_app on greenfuel_test. Both are loopback only. Keep credentials URL-encoded and out of Git. Never supply migration credentials to Next.js.

Only the future supervised server uses [.env.production.example](.env.production.example). It requires CRM_ENV=production, NODE_ENV=production, CRM_DATABASE_HOST and a separate PRODUCTION_DATABASE_URL with certificate verification. Do not set production values on development machines. See the [deployment plan](docs/DEPLOYMENT.md).

After authorization follow the [test-first setup and administrator procedure](docs/LOCAL_POSTGRES.md). The opt-in `npm run test:db` mutates a fresh, isolated test database. It is excluded from `verify`. The local-only `npm run bootstrap:local -- development` uses hidden interactive prompts. Do not run it before approval.

## Verification

Use `npx playwright install chromium` once for Playwright's managed browser. Alternatively, set `$env:PLAYWRIGHT_CHANNEL = "msedge"` in PowerShell to use installed Edge. Run `npm run verify` for the full sequence.

| Command | Purpose |
|---|---|
| `npm run lint` | ESLint with zero warnings |
| `npm run format:check` / `npm run format` | Check or format application and tooling sources |
| `npm run typecheck` | Generate Next route types and check strict TypeScript |
| `npm run prisma:validate` / `npm run prisma:format:check` | Check the candidate schema offline without migrations |
| `npm test` | Run Vitest unit tests |
| `npm run build` | Build locally in production mode |
| `npm run test:smoke` | After build, start a temporary server at 127.0.0.1:3187 and test desktop and mobile layouts |
| `npm start` | Preview the existing build on loopback |

Keep [the full design draft](docs/greenfuel.draft.prisma) unchanged. The [executable schema](prisma/schema.prisma) includes only organization and employee access. Verification does not apply migrations or exercise database-backed login.
