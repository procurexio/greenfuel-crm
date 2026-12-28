# Deployment plan — shared Windows 11 Pro host

**[Phase 26A](PRODUCTION_RUNBOOK.md)** Use the Windows runbook for discovery, TLS, release, supervision and recovery. All modifications require separate approval.

## Phase 24A

Keep the existing private Gmail configuration and verified sender, port 587, mandatory STARTTLS and certificate checks. See NOTIFICATIONS.md. After separate approval supervise npm.cmd run email:worker on Windows with explicit production configuration, CONFIRM_EMAIL_WORKER=approved and EMAIL_NOTIFICATIONS_ENABLED=true. Review existing pending work before activation. No production task or service installed.

## Phase 21

Configure APP_URL with the exact browser origin. HTTP loopback works only on the local device. For release use the approved HTTPS origin, an independent random 32-byte DEALER_QR_KEY encoded as 64 hex characters in secret storage and a restart. Do not reuse the development key. The key derives repeatable opaque QR values from random issuance IDs. Revoke outstanding tokens before replacing the key, then regenerate. Changing the key alone does not revoke stored digests.

Exclude request bodies, fragments, QR links and previews from logging, analytics and session replay. Apply Nginx body and per-client request limits at the trusted edge before release. Application defaults are 120 requests per minute globally and 12 per hashed credential bucket. Shared buckets can collide and saturated limits can block legitimate users. Review thresholds, QR distribution and abuse handling before exposure. Test mobile scanning on the approved origin.

## Phase 10B proposed Windows mail operations

Follow the [mail runbook](NOTIFICATIONS.md) for secret injection, APP_URL, alias verification, monitoring, restart recovery, quotas and rotation. Permit outbound smtp.gmail.com TCP 587 with verified STARTTLS only after deployment review. Keep SMTP secrets in the separately supervised worker environment and out of client variables. No production worker, firewall or scheduler changes were made.

A-014 selects Nginx, win-acme, a supervised Next.js production process and PostgreSQL. Preparation only. No server inspection or deployment. Obtain authorized configuration details before confirming runtime versions and hosting configuration. Avoid changes to other hosted projects.

## Phase 09B.2 host report — supplied by Aman, 25 December 2026

The intended machine is **Windows 11 Pro x64**, version 10.0.26300, serving other projects. Earlier references to Windows Server describe the machine's intended function. A-015 records the edition correction. No remote inspection, configuration or deployment was performed by Codex.

| Reported inventory | Details |
|---|---|
| CPU and RAM | 8 logical processors, 31.69 GB RAM |
| Disk usage and free space | C: 93.27 GB used, 155.83 GB free. D: 14.85 GB used, 208.93 GB free. |
| Database | PostgreSQL server and client 17.12, postgresql-x64-17 running, automatic startup. Administrator authenticated at 127.0.0.1 port 5432. No GreenFuel databases reported. |
| Settings | listen_addresses = '*', password_encryption = scram-sha-256, ssl = off, max_connections = 100, shared_buffers = 128MB, timezone = Asia/Calcutta |
| Storage | C:\Program Files\PostgreSQL\17\data with postgresql.conf and pg_hba.conf. Keep PostgreSQL here unless a separate data move is approved. |

**Release blockers.** Successful authentication conflicts with the reported empty PowerShell listener result. Verify the OS socket owner and PostgreSQL backend in the same machine and network context. Wildcard binding alone does not establish external reachability. Roles, effective HBA rules, firewall policy, existing workload, peak memory, disk I/O and backup capacity remain unknown. The connection ceiling is shared. Do not allocate all 100 slots to CRM or tune the cluster from this snapshot.

PostgreSQL SSL is off. The runtime requires verified TLS even for a production loopback connection. Provision a trusted database chain and certificate matching the approved host, then verify the application connection and reject unencrypted production sessions under a separately approved DBA change. [PostgreSQL TLS setup](https://www.postgresql.org/docs/17/ssl-tcp.html) is separate from Nginx browser TLS. Never disable certificate verification or bypass production validation.

### Compatibility decision

[Microsoft release history](https://learn.microsoft.com/en-us/windows/release-health/windows11-release-information) lists the 26300 family under 26H2. Confirm DisplayVersion, full revision, patch channel and [Pro lifecycle](https://learn.microsoft.com/en-us/lifecycle/products/windows-11-home-and-pro) before sign-off. [Node 24 x64](https://github.com/nodejs/node/blob/v24.x/BUILDING.md) and [Next.js](https://nextjs.org/docs/app/getting-started/installation) support Windows. The [PostgreSQL 17 installer matrix](https://www.postgresql.org/download/windows/) names Server 2019/2022 as tested platforms and describes comparable desktop releases as expected to work. This is not a production certification for this PC. Verify the supported [win-acme](https://www.win-acme.com/manual/getting-started) build, scheduled renewal identity and the Windows Nginx limitations below. Obtain IT approval for desktop licensing, availability, unattended restarts, sleep policy, update windows, power recovery, endpoint security and recovery targets. Capacity is preliminary.

Proposed only, subject to D: reliability and ACL review: D:\GreenFuelCRM\releases\<sha>, shared\attachments, shared\logs and shared\config beneath that dedicated root. Keep certificate keys in an independently protected store. Use separate off-host backups. No folders created.

### Operator checklist for the future host — read-only

Only an authorized operator on that machine should run this block. Keep raw host, network and role information private. No provisioning, reload, service, proxy or firewall changes. Run in elevated PowerShell for full socket visibility.

```powershell
Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion' |
  Select-Object ProductName, DisplayVersion, CurrentBuild, UBR
Get-Service -Name postgresql-x64-17
Get-NetTCPConnection -State Listen -LocalPort 5432 -ErrorAction Stop |
  Select-Object LocalAddress,LocalPort,OwningProcess,@{Name='Process';Expression={(Get-Process -Id $_.OwningProcess).ProcessName}}
netstat.exe -ano -p TCP | Select-String ':5432\s'
Get-NetFirewallProfile | Select-Object Name,Enabled,DefaultInboundAction
$bin = 'C:\Program Files\PostgreSQL\17\bin'
& "$bin\pg_isready.exe" -h 127.0.0.1 -p 5432 -U postgres -d postgres
& "$bin\psql.exe" -X -W -h 127.0.0.1 -p 5432 -U postgres -d postgres
```

At the password prompt enter the local database administrator password on that machine only. Inside psql:

```sql
BEGIN READ ONLY;
SELECT current_database(), inet_server_addr(), inet_server_port(), pg_backend_pid();
SELECT name, setting FROM pg_settings WHERE name IN
 ('server_version','port','listen_addresses','ssl','password_encryption','data_directory','hba_file','config_file');
SELECT ssl, version FROM pg_stat_ssl WHERE pid = pg_backend_pid();
SELECT rule_number, type, database, user_name, address, netmask, auth_method, error IS NOT NULL AS invalid
FROM pg_hba_file_rules ORDER BY rule_number;
SELECT count(*) AS crm_roles FROM pg_roles WHERE rolname ~ '^greenfuel_';
SELECT count(*) AS crm_databases FROM pg_database WHERE datname ~ '^greenfuel_';
SELECT backend_type, count(*) FROM pg_stat_activity WHERE pid <> pg_backend_pid() GROUP BY backend_type;
COMMIT;
\q
```

If the listener is still missing, repeat both socket commands in another elevated shell while psql remains connected. Check host context, port, IPv4/IPv6 and forwarding with IT. The backend PID may differ from the listener PID. Have IT review effective inbound rules including profile, address scope, program rules, GPO and upstream controls. Do not open a port to diagnose this.

## Discovery checklist
Use this checklist with the authorized Windows administrator for O-07. Reported values still require independent verification. Collect read-only inventory and sanitized answers only. Keep credentials, private keys, connection strings, internal network details and raw configuration exports out of Git and chat.

For each item record the owner, date, observed value or unknown, evidence reference, compatibility outcome and next action. Use a restricted internal record for sensitive evidence.

### 1. Host and capacity
- [ ] Confirm Windows 11 edition, release, build, architecture, patch status, support window and pending reboot.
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
- Proposed starting limits are 1 MiB requests and [IP throttling](https://nginx.org/en/docs/http/ngx_http_limit_req_module.html): 10 POSTs per minute with a burst of five on the public pages, 120 with a burst of 40 for staff, because one office shares one address, and 30 requests of any kind per second. Rejection is 429. Tune locally for NAT and future uploads. Retain account throttling, require shared accounting before scaling and alert on repeated failures. Avoid logging cookies, bodies, URL queries, credentials or tokens.
- First issue an HTTP-only challenge configuration for the approved host. Do not activate TLS references before PEM files exist. Configure win-acme for manual host source, Let's Encrypt and [filesystem HTTP-01](https://www.win-acme.com/reference/plugins/validation/http/filesystem) using the exact challenge webroot. Verify external DNS and reachability before issuance. Keep all other HTTP traffic redirected to the fixed HTTPS host once live. If HTTP-01 is unavailable obtain approval for DNS validation.
- Choose [PEM export](https://www.win-acme.com/reference/plugins/store/pemfiles) with an isolated protected export folder and CRM-specific name. Use the chain.pem output including the leaf and key.pem output for Nginx. Limit key access to the renewal identity and Nginx reader. Keep private keys off Git and outside the ACME webroot.
- Inspect the existing [win-acme renewal task](https://www.win-acme.com/manual/automatic-renewal) before scheduling. Configure a reviewed [post-renewal hook](https://www.win-acme.com/reference/plugins/installation/script) under change approval. Stage the pair, verify host, expiry, chain and key match, retain the old pair and activate both together. Run `nginx.exe -p <approved-prefix> -c <approved-config> -t` then only on success use the same executable, prefix and config with `-s reload`. Confirm correct PID, presented certificate and every affected site. Restore previous files on failure and alert. Never kill all Nginx processes. Monitor task result and certificate expiry independently.

### Backups, rollback and operations

Agree recovery time, recovery point and retention with GreenFuel. Back up database, role definitions, private files and configuration on a coordinated schedule with an encrypted off-host copy. Use a consistent snapshot or quiesce writes for paired database/file backups. Validate restoration and attachment references locally using synthetic or sanitized data. Never transfer real customer data to the developer PC.

Monitor service state, restarts, CPU, memory, disk, database connections, backup age, HTTP latency, 429/5xx rates, TLS expiry and sanitized application errors. Probe / and /login for availability only. A 200 response does not verify storage or login. Require a scoped readiness check before release. Test approved health probes after restarts and renewals.

On failure suspend CRM writes, preserve evidence and route only CRM back to its prior release and configuration if schema compatible. Otherwise obtain DBA approval for a forward fix or coordinated database and attachment recovery to a verified point. Reconcile intervening writes. Never automatically down-migrate or overwrite the live database. Recheck affected services and record outcome.
