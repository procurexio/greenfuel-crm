# Deployment plan — existing Windows Server

A-014 selects Nginx, win-acme, a supervised Next.js production process and PostgreSQL. Preparation only. No server inspection or deployment. Obtain authorized configuration details before confirming runtime versions and hosting configuration. Avoid changes to other hosted projects.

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
- [ ] Confirm isolation between the local Windows development/test machine and production for ports, identities, databases, files, secrets and logs. Establish release owner, rollback owner and maintenance schedule.

### 3. Network and HTTPS
- [ ] Confirm internal, VPN and internet access separately for staff, mobile engineers and dealer intake. Identify public routing restrictions and how staff routes remain protected.
- [ ] Inventory existing Nginx or other listener versions, enabled proxy capabilities, existing sites and bindings, available hostnames, DNS ownership, TLS termination and certificate renewal owner.
- [ ] Review allowed traffic paths, private application listener, forwarded header trust, upload limits, request timeouts, rate limiting and any upstream gateway restrictions.
- [ ] Confirm outbound access needs for identity, monitoring and approved updates. Record who reviews firewall changes. Discovery does not authorize changes.

### 4. Database and identity
- [ ] Confirm PostgreSQL availability or permission to provision, host placement, supported versions, private connectivity, transport protection, connection budget, storage and responsible DBA.
- [ ] Establish separate application and migration privileges, database ownership, timezone, locale, collation and any legacy data import requirements. Obtain field definitions or synthetic samples only.
- [ ] Identify local accounts or company identity provider, supported protocol, callback restrictions, MFA, session revocation, account disablement and administrator recovery. Review the local credential decision A-013 against these requirements.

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

## Approved topology and release gates

Development, integration tests and restore rehearsals run on the local Windows PC. GreenFuel hosts production only. No server operations are authorized in Phase 09B. Each production change requires an approved operator, target, immutable Git SHA, maintenance window, prior configuration snapshot, verified backups and a rollback owner. Stop on a missing check. No unattended deployment script is supplied.

### Compatibility and isolation

- Baseline tested locally with Node 24.22.1, npm 11, Next 16.5.3, Prisma 7.10.1. Verify supported security patches, Windows build, CPU architecture, native dependencies, TLS, supervisor and win-acme requirements before deployment. Select a supported [PostgreSQL major and current patch](https://www.postgresql.org/support/versioning/) after local verification.
- [Nginx for Windows](https://nginx.org/en/docs/windows.html) is officially beta with one effective worker. Review resource headroom, load limits and failure isolation before accepting this production host. If unsuitable, escalate topology for approval. Do not switch proxies unilaterally.
- Use a dedicated CRM service identity and a unique directory tree under an approved root with releases/<sha>, per-release writable Next cache, protected shared secrets, private attachments, logs and backups. No shared working directory, global Node upgrade, system PATH changes or writes to other sites. Grant runtime read/execute on release files and write only where necessary. Keep uploads outside public, webroot and release folders. Restrict file types and size, scan uploads and authorize each retrieval.
- Record a free internal port and bind only 127.0.0.1. Inventory all listener addresses, SNI names, existing certificate renewals, PID files, prefixes and service accounts. If another service owns 80/443, stop until the host owner approves routing or separate bindings. Never stop or replace another site. A shared Nginx reload touches the whole instance and requires coordination with its owner.

### Approved release procedure

1. Review the exact commit, tests, lockfile, migration SQL and rollback compatibility locally. Use a detached checkout of the approved SHA in a new release directory. Verify clean status and SHA. No pull into a running release. Build on compatible isolated Windows using `npm ci` including dev dependencies and `npm run build` (includes Prisma generation). Do not inject production secrets at build time. Transfer the verified release with required runtime assets and checksum manifest. Retain the previous release.
2. In a separately approved change, have the DBA provision a private production database, a non-login owner, isolated migrator and a dedicated restricted runtime role ending in _app. Restrict network access and PostgreSQL client authentication to approved sources. Require verified TLS with a matching certificate and trust chain. No public database port. Revoke public create/connect, deny DDL and role management to the web process. Review the explicit table/column grants in [local setup](LOCAL_POSTGRES.md) against each migration.
3. Take a consistent backup and confirm the intended existing database, server identity, owner, migration history and pending changes. [Prisma migrate deploy](https://www.prisma.io/docs/cli/migrate/deploy) applies all pending migrations and may create a missing database. Never grant CREATEDB. Require a separately reviewed, private Prisma 7 config with the approved schema and migration paths and migrator URL from the DBA secret store. Example operator command after explicit target confirmation is `npx --no-install prisma migrate deploy --config <approved-private-config>`. Never use local config, db push, migrate dev, reset or application credentials here. Capture sanitized output and verify history. Clear elevated credentials before service startup. Production provisioning and initial administrator creation still need separate authorization and design.
4. Configure an approved Windows service supervisor with a unique service name, pinned absolute node.exe, release working directory and arguments `node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port <approved-port>`. Use delayed automatic startup, graceful stop, restart with backoff, bounded retries, crash-loop alerts and rotated restricted logs. Inject .env.production.example variables through protected service configuration. Do not copy local env files. Use the same isolation for Nginx process supervision. Verify the service cannot alter other releases.
5. Check local listener, HTTPS route, redirects and session cookie attributes after approved cutover. Verify neighboring sites against their pre-change health baseline. Retain previous bindings and configuration until acceptance.

### Nginx and certificate lifecycle

- The [Nginx include](../deployment/windows/greenfuel.nginx.conf.example) is a non-executable template for http context. Replace every token with operator-validated values. Use a fixed DNS host, numeric allocated port and quoted Windows paths with forward slashes. Ensure an existing default host rejects unknown names. Match approved listeners and avoid duplicate maps or zones. No attachment or secret directories may be exposed.
- Use the [Next self-hosting guidance](https://nextjs.org/docs/app/guides/self-hosting). Preserve Origin for Server Actions. Overwrite host, scheme, port and client IP headers at the trusted edge. Never accept arbitrary incoming forwarded chains. If another trusted load balancer exists, review its exact source allowlist and real IP handling first. Block direct upstream access. Same-host processes are also a trust boundary. Use Secure, HttpOnly, host-only SameSite Strict cookies and HTTPS only for login.
- Proposed starting limits are 1 MiB requests and [IP throttling](https://nginx.org/en/docs/http/ngx_http_limit_req_module.html) on all POSTs including login actions, 10/minute with a burst of five and 429 rejection. Tune locally for NAT and future uploads. Retain account throttling, require shared accounting before scaling and alert on repeated failures. Avoid logging cookies, bodies, URL queries, credentials or tokens.
- First issue an HTTP-only challenge configuration for the approved host. Do not activate TLS references before PEM files exist. Configure win-acme for manual host source, Let's Encrypt and [filesystem HTTP-01](https://www.win-acme.com/reference/plugins/validation/http/filesystem) using the exact challenge webroot. Verify external DNS and reachability before issuance. Keep all other HTTP traffic redirected to the fixed HTTPS host once live. If HTTP-01 is unavailable obtain approval for DNS validation.
- Choose [PEM export](https://www.win-acme.com/reference/plugins/store/pemfiles) with an isolated protected export folder and CRM-specific name. Use the chain.pem output including the leaf and key.pem output for Nginx. Limit key access to the renewal identity and Nginx reader. Keep private keys off Git and outside the ACME webroot.
- Inspect the existing [win-acme renewal task](https://www.win-acme.com/manual/automatic-renewal) before scheduling. Configure a reviewed [post-renewal hook](https://www.win-acme.com/reference/plugins/installation/script) under change approval. Stage the pair, verify host, expiry, chain and key match, retain the old pair and activate both together. Run `nginx.exe -p <approved-prefix> -c <approved-config> -t` then only on success use the same executable, prefix and config with `-s reload`. Confirm correct PID, presented certificate and every affected site. Restore previous files on failure and alert. Never kill all Nginx processes. Monitor task result and certificate expiry independently.

### Backups, rollback and operations

Agree recovery time, recovery point and retention with GreenFuel. Back up database, role definitions, private files and configuration on a coordinated schedule with an encrypted off-host copy. Use a consistent snapshot or quiesce writes for paired database/file backups. Validate restoration and attachment references locally using synthetic or sanitized data. Never transfer real customer data to the developer PC.

Monitor service state, restarts, CPU, memory, disk, database connections, backup age, HTTP latency, 429/5xx rates, TLS expiry and sanitized application errors. Probe / and /login for availability only. A 200 response does not verify storage or login. Require a scoped readiness check before release. Test approved health probes after restarts and renewals.

On failure suspend CRM writes, preserve evidence and route only CRM back to its prior release and configuration if schema compatible. Otherwise obtain DBA approval for a forward fix or coordinated database and attachment recovery to a verified point. Reconcile intervening writes. Never automatically down-migrate or overwrite the live database. Recheck affected services and record outcome.
