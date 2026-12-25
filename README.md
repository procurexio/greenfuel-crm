# GreenFuel CRM

Responsive complaint management and product repair workflow for GreenFuel. Field engineers access the web application through mobile browsers. The application will run on GreenFuel's existing Windows Server after infrastructure assessment.

## Current stage
The local Next.js foundation provides a static status page and a validation-only Prisma candidate. No business features, authentication, database or deployment are configured. The original scope and subsequent clarifications are captured in the requirements and decision log.

## Start here
1. Read [AGENTS.md](AGENTS.md) and [requirements](docs/REQUIREMENTS.md).
2. Read [progress](docs/PROGRESS.md), [decisions](docs/DECISIONS.md) and [roadmap](docs/ROADMAP.md).
3. Review the [permissions](docs/PERMISSIONS.md), [workflow](docs/WORKFLOW.md), [architecture](docs/ARCHITECTURE.md), [database](docs/DATABASE.md) and [API](docs/API.md).
4. Follow [coding standards](docs/CODING_STANDARDS.md), [design system](docs/DESIGN_SYSTEM.md), [testing](docs/TESTING.md) and [deployment](docs/DEPLOYMENT.md).

## Stack
See the [architecture](docs/ARCHITECTURE.md) and [local compatibility decisions](docs/DECISIONS.md). Production compatibility requires separate Windows Server discovery.

## Using Codex
Open this repository in Codex. Start a new task by asking it to read AGENTS.md and docs/PROGRESS.md, inspect the repository, and complete only the next agreed task. Keep all business decisions in Git. Review diffs and verification before approving any commit. Do not upload real customer records or production credentials into chat.

## Local setup
Use Node 24 (.nvmrc) and npm 11. From the repository root run

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:3000. No environment file is necessary. If needed, copy .env.example to .env.local. Next validates optional DATABASE_URL during configuration. Only a loopback PostgreSQL URL for greenfuel_dev without query overrides is accepted. No connection is made. Never supply production values.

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

Keep [the original design draft](docs/greenfuel.draft.prisma) unchanged. The [candidate](prisma/schema.prisma) has no generator or database URL. Database provisioning and migrations require separate approval.
