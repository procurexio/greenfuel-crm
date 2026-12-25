# GreenFuel CRM

Responsive complaint management and product repair workflow for GreenFuel. Field engineers access the web application through mobile browsers. The application will run on GreenFuel's existing Windows Server after infrastructure assessment.

## Current stage
Documentation baseline updated 25 December 2026. The original scope was approved; latest clarifications are captured in the requirements and decision log. No application, database, Git remote, or deployment has been created by this documentation kit.

## Start here
1. Read [AGENTS.md](AGENTS.md) and [requirements](docs/REQUIREMENTS.md).
2. Read [progress](docs/PROGRESS.md), [decisions](docs/DECISIONS.md) and [roadmap](docs/ROADMAP.md).
3. Review the proposed [permissions](docs/PERMISSIONS.md), [workflow](docs/WORKFLOW.md), [architecture](docs/ARCHITECTURE.md), [database](docs/DATABASE.md) and [API](docs/API.md).
4. Follow [coding standards](docs/CODING_STANDARDS.md), [design system](docs/DESIGN_SYSTEM.md), [testing](docs/TESTING.md) and [deployment](docs/DEPLOYMENT.md).

## Planned stack (verify before setup)
Next.js App Router, TypeScript, Tailwind CSS, PostgreSQL and Prisma, server-side authentication/authorization, Zod validation, Excel export, automated tests. Specific versions and compatibility will be confirmed from official documentation when implementation begins.

## Using Codex
Open this repository in Codex. Start a new task by asking it to read AGENTS.md and docs/PROGRESS.md, inspect the repository, and complete only the next agreed task. Keep all business decisions in Git. Review diffs and verification before approving any commit. Do not upload real customer records or production credentials into chat.

## Local setup
Pending project initialization. Do not assume that package.json, environment variables, database, scripts or services exist yet. Once initialized, document exact setup and test commands here and provide a safe .env.example.
