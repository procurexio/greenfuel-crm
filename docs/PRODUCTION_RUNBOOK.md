# Phase 26A | Windows operations runbook

Preparation only. No production execution evidence. Phase 25 user acceptance and company master data sign-off remain separate. Record the approver, operator, change window, machine, approved release SHA, recovery evidence and rollback owner privately for each change. Stop on unexpected output or nonzero exit. Never paste secrets, identities, dumps, hostnames or raw configuration into tickets.

## Read-only inventory

Reported Windows 11 Pro x64, 8 logical processors, 32 GB RAM, C and D drives, shared Nginx, win-acme, MySQL and PostgreSQL 17.12. Previous reports include wildcard PostgreSQL binding, inconsistent listener results, SCRAM loopback rules, TLS off, no CRM databases or roles, no other clients and disabled firewall profiles. Reconfirm everything. Capacity, operating system lifecycle, concurrent access licensing and availability require IT review. Keep MySQL and all other sites untouched. [Nginx on Windows](https://nginx.org/en/docs/windows.html) is beta with one effective worker. Require capacity evidence before accepting this platform.

From an authorized inspection session use reviewed discovery files only. Substitute existing absolute paths locally.

~~~powershell
.\discover.ps1 -NginxConfig $activeConfig -WacsExe $existingWacs -BackupPath $existingBackupDirectory
& $existingNginx -v
& $psql -X -W -h 127.0.0.1 -p 5432 -U postgres -d postgres -f .\discover.sql
~~~

Follow nested Nginx includes privately. Match running executable, prefix, config and scheduled task actions to service owners. Check renewal schedule, last result, certificate expiry and access rights. Return sanitized versions, free space, service state, port conflicts, backup status and security flags. Confirm CRM DNS, previous sites' health, actual remote access path, unused loopback port and supervisor. Resolve any discrepancies before 26B.

## Isolation and release

Proposed D:\GreenFuelCRM after disk and backup approval. Use releases\<commit>, operations, shared\config, shared\attachments, shared\logs and backups. Disable broad inherited writes. Administrators and deployment identity manage release and operations files. Separate non-admin web and worker identities read their own configuration and code, write separate logs and only necessary caches. Restrict attachment storage outside web roots. Only backup operators access archives. Keep Nginx and renewal keys separate. Verify effective permissions under each identity. Never copy local .env files, test fixtures or node_modules.

In a clean build workspace use the approved Node/npm versions and trusted remote. Verify reviewed commit and clean status, including ignored configuration files. Check each command before continuing.

~~~powershell
git checkout --detach $commit
git rev-parse HEAD
git status --porcelain
npm.cmd ci
npm.cmd run prisma:generate
npm.cmd run build
~~~

Build without production credentials. Record lockfile and artifact hashes. Preserve previous release, overrides, task definitions and proxy configuration. Never build over active files. Reject mismatched artifacts.

## Network change window

Require console recovery and a second confirmed management connection. Inventory all existing inbound dependencies, management source ranges, remote desktop, MySQL clients, application ports, DNS, SMTP and ACME egress. Export firewall policy privately and record existing profile states. Have IT pre-stage scoped management and required site rules before enabling default inbound blocking one profile at a time. Test each existing service from approved clients and restore approved previous rules from console on regression. No public Node, database or management ports. Allow public HTTP challenge and HTTPS only as authorized. Verify IPv4 and IPv6 exposure independently.

After client inventory and backup, propose PostgreSQL listen_addresses='localhost' only if compatible. Otherwise stop for architecture review. Use ssl=on, a dedicated server chain and private key readable only by service and administrators, TLS 1.2 minimum, renewal alerts and a private DNS SAN resolving only to 127.0.0.1. Preserve independent web certificate renewal. Plan authorized restart for listener changes. Put CRM-specific HBA rules ahead of broader allows, preserving other client access.

~~~text
hostssl greenfuel_prod greenfuel_prod_app,greenfuel_prod_migrator 127.0.0.1/32 scram-sha-256
host all greenfuel_prod_app,greenfuel_prod_migrator all reject
~~~

Review other database roles and block unintended connections to CRM. Validate pg_file_settings and pg_hba_file_rules, reload HBA in the window and recheck actual sockets. Require [verify-full](https://www.postgresql.org/docs/17/libpq-ssl.html) with trusted CA for libpq. Independently prove app, CLI and backup clients reject wrong hostname, unknown issuer and plaintext in rehearsal. Inspect pg_stat_ssl. Stop if any test fails.

## Initial database installation only

Templates require host-specific review and a full isolated rehearsal. Use a fresh private console without transcription. Set $dns to approved database SAN, $ca to protected CA path, $psql to approved absolute executable, $cluster to independently verified pg_control_system system_identifier and $commit to the full approved SHA. Verify machine, DNS and cluster against change ticket before every stage. Run only one approved stage at a time from release root. No local scripts, db push, dev migrations, reset or repair by guessing.

~~~powershell
$env:PGSSLMODE='verify-full'
$env:PGSSLROOTCERT=$ca
& $psql -X -W -h $dns -p 5432 -U postgres -d postgres -v cluster=$cluster -f deployment/windows/provision.sql
~~~

Supply independent vault passwords interactively. Database creation cannot roll back with role creation. Stop on partial state. Confirm owner NOLOGIN, schema CREATE only for migrator among runtime identities and no privileged memberships. Recheck cluster ID and take recoverable backup. In a separate private process set only these application controls.

~~~powershell
$env:NODE_ENV='production'
$env:CRM_ENV='production'
$env:CRM_DATABASE_HOST=$dns
$env:NODE_EXTRA_CA_CERTS=$ca
$argsDb=@{DbHost=$dns;Commit=$commit;Psql=$psql}
.\deployment\windows\migrate.ps1 @argsDb -Operation status
~~~

Initial status may exit nonzero. Investigate and confirm only expected pending migrations 0001 through 0026. Review SQL and checksums against release. After separate approval run the deploy line once. Require successful status and compare all migration names, hashes, completion and rollback flags before grants. The wrapper clears PGSSL variables.

~~~powershell
.\deployment\windows\migrate.ps1 @argsDb -Operation deploy
.\deployment\windows\migrate.ps1 @argsDb -Operation status
$env:PGSSLMODE='verify-full'
$env:PGSSLROOTCERT=$ca
& $psql -X -W -h $dns -p 5432 -U greenfuel_prod_migrator -d greenfuel_prod -f deployment/windows/grants.sql
~~~

Inspect effective table, sequence and column privileges. Confirm app cannot create objects, alter history, delete, change global roles or read migration metadata. Check normal reads and permitted writes with synthetic identities in rehearsal. No default future grants. Later releases require a new reviewed baseline guard.

The administrator commands are listed in [ADMINISTRATOR.md](ADMINISTRATOR.md). After named administrator authorization and verifying empty installation run only once as migration object owner.

~~~powershell
.\deployment\windows\migrate.ps1 @argsDb -Operation bootstrap
~~~

The script asks for the email address of the administrator. Every sign-in needs a code sent there, so test the mail settings before opening the CRM. Recovery is only on the server: the same command with admin-email or admin-password. add-developer, developer-password and remove-developer manage developers. Confirm one active global membership, bootstrap audit, login and logout. Investigate any partial outcome without retry. Close migration console and remove standing access.

## Supervised runtime

Use .env.production.example as a field inventory. Inject secrets before process creation via approved supervisor or ACL-protected separate environment files outside Git. Use absolute pinned node.exe and release working directory. No machine-wide secrets. Use production HTTPS APP_URL, private CA at startup, URL-encoded app password, independent random QR key, CRM_STORAGE_DIR and no migration URL. Point CRM_STORAGE_DIR at shared\attachments, outside every release, and give only the web identity write access. Never place it under an Nginx root. Preserve QR key through releases. Rotation requires link review.

Prefer existing validated supervisor. Otherwise propose Task Scheduler with dedicated least-privilege batch identities, run when logged off, delayed startup for web, no web time limit, three failure restarts one minute apart, IgnoreNew and monitored exit codes. Create disabled tasks privately through the GUI after approval, no command-line passwords. Example arguments with approved absolute file paths and confirmed free port substituted.

~~~text
GreenFuel-Web     --env-file="<web file>" node_modules/next/dist/bin/next start -H 127.0.0.1 -p <port>
GreenFuel-Mail    --env-file="<worker file>" --conditions=react-server scripts/email.mts worker
~~~

Worker is a separate recurring one-shot task, proposed every minute, no overlap. Keep disabled until sender, SMTP TLS, credentials, enabled policies, pending backlog, retries and recipient authorization reviewed. The web process also gets the SMTP settings, for invitations and password resets. Only the worker gets CONFIRM_EMAIL_WORKER=approved. Never replay ambiguous deliveries automatically. Monitor overdue leases, oldest pending, failures and worker heartbeat. Require protected rotating stdout/stderr capture via reviewed supervisor, task history and alerting before activation. Exclude credentials, tokens, addresses and request bodies.

~~~powershell
Get-ScheduledTask -TaskName GreenFuel-Web | Select-Object State,Actions,Principal
Get-ScheduledTaskInfo -TaskName GreenFuel-Web
if ($env:COMPUTERNAME -cne $approvedMachine -or (Read-Host 'Confirm authorized web start with release SHA') -cne $commit) {throw 'Stop'}
Enable-ScheduledTask -TaskName GreenFuel-Web -ErrorAction Stop
Start-ScheduledTask -TaskName GreenFuel-Web -ErrorAction Stop
(Invoke-WebRequest -UseBasicParsing "http://127.0.0.1:$port/login").StatusCode
~~~

Verify actual bound PID, login page content, HTTPS protected redirects, database-backed access and neighboring sites. For restart drain traffic, disable triggers, wait for worker completion and graceful web exit. Stop-ScheduledTask can force termination. Require separate outage approval if needed. Verify no orphan listener and re-enable only approved tasks. Rehearse reboot and crash recovery.

## Proxy and certificates

Back up active prefix and include tree. Render deployment/windows/greenfuel.nginx.conf.example in existing http context once. Replace CRM_HOST with approved public DNS, CRM_PORT with loopback port, CRM_LOG_DIR with restricted logs, ACME_WEBROOT with dedicated challenge root and FULL_CHAIN_PEM and PRIVATE_KEY_PEM with protected PEM paths. Use forward slashes. Check default host, duplicate names, inherited headers and real-IP trust. Initially serve HTTP challenge only with other CRM requests returning 503. Test challenge path externally before issuance.

Use existing win-acme advanced single-host filesystem validation, PEM store and existing renewal scheduler after authorization. Validate staging separately before live issuance. Bind [installation script](https://www.win-acme.com/reference/plugins/installation/script) to renew.ps1 with approved computer, prefix, config and renewal ID. Inject CRM_RENEWAL_ID and CRM_RELOAD_APPROVAL (Computer|Prefix|Config|RenewalId) via protected hook environment. Verify exact renewal identity, chain, key permissions and expiry. Rehearse failed validation and expiry alerts.

~~~powershell
& $existingNginx -p $prefix -c $activeConfig -t
if ($LASTEXITCODE -or $env:COMPUTERNAME -cne $approvedMachine -or (Read-Host 'Confirm approved reload with CRM hostname') -cne $crmHost) {throw 'Stop'}
& $existingNginx -p $prefix -c $activeConfig -s reload
~~~

Confirm HTTPS certificate, redirects, cookie flags, QR link handling, 429 behavior, exports and other virtual hosts. Restrict error logs which may contain URLs. Restore previous include and PEM pair, retest and obtain reload approval on failure.

## Recovery and capacity

Agree RPO, RTO, backup frequency, retention, key custody and restore operator before release. Schedule encrypted off-host immutable backups and pre-change snapshots. Include ACLs, roles securely without passwords, configuration and key recovery separately. Back up shared\attachments with the database, database first, so that every record has its file. Use verified TLS and authorized database reader with complete object access. Validate a new private archive path and approved cluster first. [PostgreSQL logical dumps](https://www.postgresql.org/docs/17/backup-dump.html) require a separate WAL/base backup plan for point-in-time recovery.

~~~powershell
if (!$approvedMachine -or $env:COMPUTERNAME -cne $approvedMachine -or (Test-Path $archive) -or (Read-Host 'Confirm authorized backup with database hostname') -cne $dns) {throw 'Stop'}
& $pgDump -W -h $dns -p 5432 -U $backupRole -Fc -f $archive greenfuel_prod
if ($LASTEXITCODE) {throw 'Backup failed'}
& $pgRestore --list $archive | Out-Null
if ($LASTEXITCODE) {throw 'Archive unreadable'}
Get-FileHash $archive
~~~

Use absolute version-matched utilities. Monitor failures, age, storage, off-host checksums and access. Prove restoration on a disconnected recovery host without SMTP or production routes. Recreate role definitions without live credentials and empty greenfuel_restore with matching owner. Verify recovery cluster ID independently.

~~~powershell
if (!$recoveryMachine -or $env:COMPUTERNAME -cne $recoveryMachine -or $recoveryMachine -ieq $approvedMachine -or (Read-Host 'Confirm isolated restore') -cne 'greenfuel_restore') {throw 'Stop'}
& $pgRestore -W -h $recoveryDns -U $restoreOperator --exit-on-error --single-transaction -d greenfuel_restore $archive
~~~

Verify schema, object ownership, grants, constraints, migration checksums, row counts, audit history and protected workflows. Record elapsed time and recoverable timestamp. On release failure pause traffic and mail, preserve evidence and new writes, revert web and worker paths only if schema compatible. Otherwise require reviewed forward correction or separate restore and reconciliation approval. Never restore over a live database.

Before opening traffic replay representative synthetic concurrency in isolation for login, dealer intake, dashboards, reports, Excel, complaint mutations and mail backlog. Compare p95 latency, error rate, memory, CPU, disk, locks, pool waits and adjacent application impact against agreed limits. Test restart persistence and distributed bursts. Login buckets use five attempts per database minute across processes. Truncated hashes can collide and targeted denial is possible. Monitor bucket growth and shared-IP false positives. Require proxy throttling, reviewed thresholds and operational sign-off.
