# Deployment plan — existing Windows Server

Status: proposal; server not inspected and no deployment attempted. Obtain authorized configuration details before choosing final stack/services. Avoid changes to other hosted projects.

## Discovery checklist
Windows Server version, CPU/RAM/free disk, existing Node runtime and apps, current IIS/reverse proxy or other web server, database engine/capacity/availability, domains/TLS and network/firewall, service account permissions, backup system, log rotation, expected user volume, attachment storage, test environment and support ownership. Do not request secrets in chat.

## Proposed topology
Existing HTTPS proxy routes CRM host to isolated supervised Next.js Node process. PostgreSQL local or approved private server with least-privilege app role, separate test and prod DB. Secure file storage directory outside webroot with ACLs and app-scoped access. No publicly exposed database or file share. Configure runtime/service separately from other applications. Native mobile distribution not required.

## Release process (before production)
- Git-reviewed release and lockfile; validated build/tests and migrations on staging; environment variables and secrets supplied by authorized admin.
- Database and attachment backup, tested restore and migration rollback approach; avoid destructive changes, do not use development reset.
- Configure DNS/TLS, proxy headers, request limits, service monitoring and logging without sensitive data; verify route and path isolation.
- Deploy approved release; smoke test login/RBAC, dealer intake, complaint workflow, exports and mobile browser. Check existing applications remain unaffected.
- If release fails, follow reviewed rollback (application version and compatible DB recovery), notify owner. Document service start/stop, backup, restoration and support process.
- Never deploy, alter firewall, provision secrets, migrate production or replace services without explicit approval.
