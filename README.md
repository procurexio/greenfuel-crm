# GreenFuel CRM

After-sales complaint and repair management for GreenFuel. A complaint moves from registration through site visit, plant repair and delivery to closure, and each person sees only their own next step. Field engineers use it in a mobile browser.

| Role | Does |
|---|---|
| Plant Admin | Verifies, assigns, approves plant repair, decides, closes. Manages customers, dealers and staff of the plant |
| Field Engineer | Visits, records the result, asks for plant repair |
| Plant Team | Collects, receives, enters GRN, hands over |
| Repair Centre | Diagnoses, repairs, checks quality, sends back |
| Application Administrator (IT) | Plants, zones, states, product models, Plant Admins, oversight. One account, signs in with an emailed code |
| Developer | System health, errors and the activity log. No customer data |

Dealers register complaints through a QR code without an account. Customers and dealers follow a complaint on a public, read-only tracking page.

## Documents

Start with [AGENTS.md](AGENTS.md), [the handoff](docs/HANDOFF.md) and [progress](docs/PROGRESS.md).

| For | Read |
|---|---|
| Using the app | [User guide](docs/USER_GUIDE.md) |
| First administrator, inviting everybody | [Administrator commands and onboarding](docs/ADMINISTRATOR.md) |
| What was agreed | [Requirements](docs/REQUIREMENTS.md), [decisions](docs/DECISIONS.md), [roadmap](docs/ROADMAP.md) |
| How it works | [Workflow](docs/WORKFLOW.md), [permissions](docs/PERMISSIONS.md), [notifications](docs/NOTIFICATIONS.md), [reporting](docs/REPORTING.md) |
| How it is built | [Architecture](docs/ARCHITECTURE.md), [database](docs/DATABASE.md), [API](docs/API.md), [design system](docs/DESIGN_SYSTEM.md), [coding standards](docs/CODING_STANDARDS.md) |
| Testing | [Testing](docs/TESTING.md), [acceptance plan](docs/UAT.md), [feedback](docs/UAT_FEEDBACK.md) |
| Going live | [Readiness](docs/PRODUCTION_READINESS.md), [deployment](docs/DEPLOYMENT.md), [runbook](docs/PRODUCTION_RUNBOOK.md) |

## Local setup

Node 24 (.nvmrc), npm 11 and PostgreSQL 17 on Windows. Prepare the databases once with [this guide](docs/LOCAL_POSTGRES.md).

```powershell
npm ci
scripts\migrate-local.ps1 -Stage development -Operation Migrate
npm run dev
```

Open http://127.0.0.1:3000. Run the migration script again whenever `prisma/migrations` has something new, on test before development.

Photos are kept in `private-storage`, which Git ignores. `CRM_STORAGE_DIR` moves them elsewhere and is required in production.

## Environment selection

Use [.env.example](.env.example) locally. CRM_ENV defaults to development even for a local production-mode build. Development uses DATABASE_URL with greenfuel_dev_app on greenfuel_dev. Tests use TEST_DATABASE_URL with greenfuel_test_app on greenfuel_test. Both are loopback only. Keep credentials URL-encoded and out of Git. Never supply migration credentials to Next.js.

Only the future supervised server uses [.env.production.example](.env.production.example). It requires CRM_ENV=production, NODE_ENV=production, CRM_DATABASE_HOST and a separate PRODUCTION_DATABASE_URL with certificate verification. Do not set production values on development machines. See the [deployment plan](docs/DEPLOYMENT.md).

After authorization follow the [test-first setup and administrator procedure](docs/LOCAL_POSTGRES.md). The opt-in `npm run test:db` mutates a fresh, isolated test database. It is excluded from `verify`. The administrator and developers are created and changed only with `scripts\local-access.ps1` (see the same guide), never in the CRM.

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
