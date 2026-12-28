# Production readiness — Windows 11 Pro

**[Phase 26A](PRODUCTION_RUNBOOK.md)** Release blocked. Obtain current inventory, firewall recovery and TLS evidence, restore drill, service and worker monitoring, load results and UAT sign-off including unresolved business rules and real master data. Shared login budget implemented, operational verification pending. ExcelJS chain audit remains two high and one moderate. No forced upgrade.

Host OS confirmed by the Phase 25 brief. No production inspection or changes authorized. Keep UAT loopback-only. Each open item requires an owner, dated evidence and approval before release.

## Dependency review

Phase 25 npm audit and omit-dev went from seven package findings to three. Prisma CLI 7.10.1 pins mysql2 3.24.4 and @prisma/config pins effect 3.20.0. Scoped overrides to 3.27.0 and 3.22.6 respectively passed schema validation, client generation and local migration checks. The CRM uses the PostgreSQL adapter. MySQL execution and user-defined Effect template patterns are outside the application workflow. Retest overrides on Prisma upgrades.

- [ ] Resolve or formally assess the remaining two high and one moderate package findings. ExcelJS 4.4.0 is used at runtime for report generation. Its unzipper 0.10.14 and uuid 8.3.2 ranges exclude patched 0.12.5 and 11.1.1. No untrusted archive extraction or caller-supplied UUID v3/v5/v6 buffer use identified in CRM exports. Keep imports disabled. Test a supported dependency replacement or upstream release against export and workbook round-trip checks. No forced downgrade. See TESTING.md for advisory IDs.

## Release gates

- [ ] Shared login throttling, account recovery, MFA and access review.
- [ ] Confirm and validate real master data, geography and import reconciliation.
- [ ] Provision production PostgreSQL with certificate-verified TLS, restricted runtime, separate migration and owner roles and reviewed migration history.
- [ ] Verify Windows Firewall, Nginx proxy boundaries, domain, application URL, win-acme HTTPS and automatic renewal.
- [ ] Supervise Next.js and separately authorize worker scheduling, policy activation, recipient validation and backlog isolation.
- [ ] Demonstrate encrypted backup, restoration, rollback and recovery objectives.
- [ ] Test representative data volumes, exports and concurrent workloads.
- [ ] Establish redacted logging, monitoring, alert ownership and incident response.
- [ ] Resolve critical feedback, run final consolidated verification and obtain GreenFuel sign-off. Separate deployment approval required.

## Phase 25 demonstration checkpoint

The runtime audit still reports two high and one moderate package findings. Registry review found ExcelJS 4.4.0 still requests unzipper ^0.10.11 and uuid ^8.3.0. Neither range includes the patches listed above. Keep the exporter write-only, reject uploaded workbooks and keep UAT local. Require an explicit security owner decision on residual risk or verified remediation before release. Recheck both ranges if import requirements change. No dependency override or public access was introduced for the demo.
