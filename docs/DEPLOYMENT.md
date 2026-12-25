# Deployment plan — existing Windows Server

Status: proposal; server not inspected and no deployment attempted. Obtain authorized configuration details before confirming runtime versions and hosting configuration. Avoid changes to other hosted projects.

## Discovery checklist
Use this checklist with the authorized Windows administrator for O-07. All items are unverified. Collect read-only inventory and sanitized answers only. Keep credentials, private keys, connection strings, internal network details and raw configuration exports out of Git and chat.

For each item record the owner, date, observed value or unknown, evidence reference, compatibility outcome and next action. Use a restricted internal record for sensitive evidence.

### 1. Host and capacity
- [ ] Identify Windows Server edition, release, build, architecture, patch status, support window and pending reboot.
- [ ] Record physical or virtual allocation, CPU, RAM, disk volumes, free space, growth limits and peak utilization during normal operations and backups.
- [ ] Inventory existing workloads, services, scheduled jobs, ports and maintenance windows. Identify resource limits and applications that must remain unaffected.
- [ ] Estimate staff and concurrent sessions, complaints per day, dealer bursts, attachments per case, maximum file size, retention, annual growth and largest Excel export.

### 2. Runtime and release environment
- [ ] Record existing Node versions, installation scope, service PATH and restrictions on side-by-side runtimes. Confirm who can approve Node and application services.
- [ ] Identify build host, target OS and CPU, approved package manager, registry access, outbound proxy, certificate trust and software restrictions. Confirm how Prisma runtime artifacts reach the target.
- [ ] Identify approved service supervisor, service identity, folder permissions, secret provisioning, restart policy, boot order and health monitoring.
- [ ] Confirm separate staging and production hosts or isolation controls for ports, identities, databases, files, secrets and logs. Establish release owner, rollback owner and maintenance schedule.

### 3. Network and HTTPS
- [ ] Confirm internal, VPN and internet access separately for staff, mobile engineers and dealer intake. Identify public routing restrictions and how staff routes remain protected.
- [ ] Inventory IIS or other proxy version, enabled proxy capabilities, existing sites and bindings, available hostnames, DNS ownership, TLS termination and certificate renewal owner.
- [ ] Review allowed traffic paths, private application listener, forwarded header trust, upload limits, request timeouts, rate limiting and any upstream gateway restrictions.
- [ ] Confirm outbound access needs for identity, monitoring and approved updates. Record who reviews firewall changes. Discovery does not authorize changes.

### 4. Database and identity
- [ ] Confirm PostgreSQL availability or permission to provision, host placement, supported versions, private connectivity, transport protection, connection budget, storage and responsible DBA.
- [ ] Establish separate application and migration privileges, database ownership, timezone, locale, collation and any legacy data import requirements. Obtain field definitions or synthetic samples only.
- [ ] Identify local accounts or company identity provider, supported protocol, callback restrictions, MFA, session revocation, account disablement and administrator recovery. Assess Auth.js against these requirements.

### 5. Files, resilience and operations
- [ ] Confirm private storage location, capacity, service ACLs, upload scanning, allowed formats, encryption requirements, retention and cleanup of abandoned uploads.
- [ ] Agree maximum tolerable data loss and downtime. Record backup schedule, database and file consistency method, protected backup location, retention and restore permissions.
- [ ] Obtain last restore drill date and result. Plan an isolated restore test covering linked files and database records, service recovery and rollback before release.
- [ ] Identify log destinations, redaction, retention, time synchronization, disk alerts, service failures, certificate expiry alerts, incident contacts and escalation procedure.

### 6. Before any installation
- [ ] Build a compatibility matrix covering every [preferred dependency and tool](ARCHITECTURE.md), Node, PostgreSQL, Windows, process supervision and proxy. Record exact candidate versions, official documentation URLs, review date, support constraints, observed environment and pass, fail or unknown for each row.
- [ ] Check Next.js and React peer requirements, UI and form libraries, Auth.js provider and adapter support, Prisma runtime and PostgreSQL support, chart and export libraries, build tools and test browser requirements on their intended hosts.
- [ ] Compare proposed production settings with official guidance and host restrictions. Document conflicts, owner and resolution. Return unsupported choices for review before changing the approved direction.
- [ ] Record the reviewed topology and compatibility result in this document and approved decisions in [DECISIONS.md](DECISIONS.md). Keep unresolved compatibility items pending. Installation and production changes require separate authorization.

## Proposed topology
Existing HTTPS proxy routes CRM host to isolated supervised Next.js Node process. PostgreSQL local or approved private server with least-privilege app role, separate test and prod DB. Secure file storage directory outside webroot with ACLs and app-scoped access. No publicly exposed database or file share. Configure runtime/service separately from other applications. Native mobile distribution not required.

## Release process (before production)
- Git-reviewed release and lockfile; validated build/tests and migrations on staging; environment variables and secrets supplied by authorized admin.
- Database and attachment backup, tested restore and migration rollback approach; avoid destructive changes, do not use development reset.
- Configure DNS/TLS, proxy headers, request limits, service monitoring and logging without sensitive data; verify route and path isolation.
- Deploy approved release; smoke test login/RBAC, dealer intake, complaint workflow, exports and mobile browser. Check existing applications remain unaffected.
- If release fails, follow reviewed rollback (application version and compatible DB recovery), notify owner. Document service start/stop, backup, restoration and support process.
- Never deploy, alter firewall, provision secrets, migrate production or replace services without explicit approval.
