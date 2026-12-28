# Local PostgreSQL preparation

## Everyday use

Both databases exist on the development PC. When `prisma/migrations` has something new, in a fresh PowerShell window at the repository root

```powershell
scripts\migrate-local.ps1 -Stage test -Operation Migrate
scripts\migrate-local.ps1 -Stage development -Operation Migrate
```

Test comes first. Development needs approval after the test suites pass. The script works from any earlier migration, applies the rights in `deployment/windows/grants.sql` and checks both. It asks for the migrator password and then for the runtime (`_app`) password, which are different. `-Operation Verify` only checks. If only the last password was wrong, run Verify.

Restart `npm run dev` afterwards. Close privileged windows first.

The accounts above the plants are managed only here:

| Command | Does |
|---|---|
| `scripts\local-access.ps1 -Stage development -Operation Bootstrap` | Creates the one administrator with login ID, name, email and password. Only on an empty database |
| `... -Operation AdminEmail` | Changes where the administrator's sign-in codes go |
| `... -Operation AdminPassword` | Sets a new administrator password |
| `... -Operation AddDeveloper` | Adds a developer |
| `... -Operation DeveloperPassword`, `RemoveDeveloper` | New password, or end of access |
| `... -Operation CheckAdmin` | Checks that one administrator with an email exists |

All ask for the password of the migrator login. Each account needs its own email address.

## New computer

1. Install PostgreSQL 17 with SCRAM passwords and restrict it to this computer (listener procedure below).
2. Add the access rules and run `provision-local.sql` once (Local provisioning below), then `check-local-roles.ps1`.
3. Migrate both databases as above.
4. Copy `.env.example` to `.env.local`, set DATABASE_URL for greenfuel_dev_app, and bootstrap the administrator.

## Phase 09B.2 local preflight — 25 December 2026

Local only. PostgreSQL binaries and psql 17.12 under C:\Program Files\PostgreSQL\17\bin. Running service postgresql-x64-17 matches the data directory and postmaster PID. pg_isready accepted loopback on 5432. Prior discovery showed wildcard IPv4/IPv6 binding. The initial listener was '*'. Local files have one listener directive, no active includes or auto.conf override, and only SCRAM socket/loopback rules. The follow-up snapshot found zero established PostgreSQL TCP clients and no additional database directories under base. This does not exclude scheduled or intermittent workloads.

Aman confirmed authenticated server 17.12, password_encryption=scram-sha-256, neither target database and no GreenFuel roles. No need to repeat discovery. Configuration backups for postgresql.conf, postgresql.auto.conf and pg_hba.conf were made under the current user's LocalAppData outside Git and verified by SHA-256. No live files changed during discovery.

**Completed on 25 December 2026.** The operator ran the guarded restart and passed every authenticated post-check. The service owns both loopback listeners on port 5432 and accepts connections. Do not rerun the wildcard procedure on this cluster. Retain the original backup and keep the separate pre-HBA baseline below.

### Diagnose the authenticated preflight first (historical procedure)

The supplied interactive diagnostic returned true for all seven conditions in one snapshot. The four later pasted statements omitted whitespace between SQL tokens and failed separately. The code-page warning appeared in the interactive session. Neither observation establishes what the previous script received. The old guard combined a native failure, malformed output and a false SQL predicate into one message. PowerShell's array comparison also failed to reject duplicate true rows. The original trigger cannot be inferred from the generic error alone.

On the local development machine, close only your own open clients normally. Use `\q` in each psql shell and disconnect your pgAdmin or IDE sessions. Do not terminate other users' backends. In Administrator Windows PowerShell 5.1 from this repository run

```powershell
.\scripts\secure-local-listener.ps1 -Environment development -BackupId 20261225-152320 -PreflightOnly -CompareOriginal
```

Enter passwords only at the local prompts. The first call uses a single line of SQL with quiet unaligned tuples. It requires exit 0 and exactly one row containing seven lowercase t/f fields. A valid row reports every check, including failures. With all seven passing, the optional second call uses the original multiline SQL and -At flags. It requires exactly one lowercase t. Both use the same psql target and ON_ERROR_STOP. The two statements observe different instants. No raw database output or credentials are logged. Omit -CompareOriginal for a single read-only check.

Stop on any error. Connection and authentication failures, SQL errors, client failures, unexpected output and false predicates have separate messages. A connection error alone cannot establish an incorrect password. If NoOtherClients fails, close your own clients and repeat the diagnostic. If any other check fails, investigate its cause before proceeding. Never use the manual fallback to bypass a failed guard. The socket check requires the current PostgreSQL PID to own every listener on 5432 and rejects established sessions.

The operator ran the comparison on Windows PowerShell 5.1 with PostgreSQL 17.12. All seven checks and socket checks passed. The original multiline query returned one lowercase t and exit 0. Neither a failed safety predicate nor a parsing fault reproduced.

### Approved listener change (one time only)

Aman confirmed the cluster is dedicated and approved only the listener change and service restart after a quiet-workload check. The current agent session cannot restart the service. In **Administrator PowerShell on the local development PC**, from the repository root, use the guarded script below. It implements the manual steps that follow, including the authenticated workload check. Do not run both paths.

```powershell
.\scripts\secure-local-listener.ps1 -Environment development -BackupId 20261225-152320
```

Confirm LOCAL-RESTART only on this dedicated local installation. The write path repeats the preflight. Enter the local postgres password at each psql prompt. The script re-reads the service and PID after restart, verifies ownership of every listener and requires only loopback addresses. Final SQL checks expect localhost instead of the initial wildcard. The script attempts rollback on restart or readiness failure if the edited file still matches. A failed final authenticated verification leaves the listener change in place for manual review. Do not repeat the wildcard preflight after a successful change. Do not reuse this backup ID on a different installation.

### Manual fallback preflight

Confirm the cluster is dedicated to CRM and obtain a quiet maintenance window. In a local PowerShell session run the following. The password prompt is interactive. Do not use the future production host.

```powershell
$pg = 'C:\Program Files\PostgreSQL\17'
& "$pg\bin\psql.exe" -X -W -h 127.0.0.1 -p 5432 -U postgres -d postgres
```

```sql
BEGIN READ ONLY;
SELECT count(*) AS other_clients FROM pg_stat_activity
 WHERE backend_type='client backend' AND pid <> pg_backend_pid();
SELECT count(*) AS other_databases FROM pg_database WHERE NOT datistemplate AND datname <> 'postgres';
SELECT count(*) AS config_errors FROM pg_file_settings WHERE error IS NOT NULL;
SELECT count(*) AS hba_errors FROM pg_hba_file_rules WHERE error IS NOT NULL;
SELECT sourcefile, setting, applied FROM pg_file_settings WHERE name='listen_addresses';
COMMIT;
\q
```

Stop if another client, database, configuration error or unexpected source exists. A clean snapshot still needs operator confirmation that no scheduled jobs or other projects use this instance.

### Local listener change — only after explicit approval

Use an elevated PowerShell console under the same local user. Use the exact backup directory reported during preflight. Compare **all** hashes before editing. Stop and repeat backup review if anything differs.

```powershell
$ErrorActionPreference = 'Stop'
$pg = 'C:\Program Files\PostgreSQL\17'
$data = Join-Path $pg 'data'
$backup = Join-Path $env:LOCALAPPDATA 'GreenFuel\local-pg17-backups\20261225-152320'
$service = 'postgresql-x64-17'
foreach ($name in 'postgresql.conf','postgresql.auto.conf','pg_hba.conf') {
  if ((Get-FileHash "$data\$name").Hash -ne (Get-FileHash "$backup\$name").Hash) { throw 'Review changed configuration' }
}
notepad.exe "$data\postgresql.conf"
```

Change only the active listen_addresses line to `listen_addresses = 'localhost'`. Save in the original encoding and close. Check the diff locally. After confirming the approved edit, restart only this service and check that all its listeners are loopback.

```powershell
Restart-Service -Name $service -ErrorAction Stop
Get-Service -Name $service
$listeners = @(Get-NetTCPConnection -State Listen -LocalPort 5432 -ErrorAction Stop)
$listeners | Select-Object LocalAddress,LocalPort,OwningProcess
if (!$listeners.Count -or ($listeners | Where-Object { $_.LocalAddress -notin '127.0.0.1','::1' })) { throw 'Unexpected listener' }
& "$pg\bin\pg_isready.exe" -h 127.0.0.1 -p 5432 -U postgres -d postgres
& "$pg\bin\psql.exe" -X -W -h 127.0.0.1 -p 5432 -U postgres -d postgres -c "SHOW listen_addresses; SHOW password_encryption; SELECT inet_server_addr(),inet_server_port(); SELECT rule_number,auth_method,error IS NOT NULL AS invalid FROM pg_hba_file_rules;"
```

Rollback only for this approved change if verification fails. Check no intervening edits, restore only the original postgresql.conf and return to the previous listener state. Repeat the checks, expecting the previous wildcard listener. Record and investigate the failure before provisioning.

```powershell
Copy-Item -LiteralPath "$backup\postgresql.conf" -Destination "$data\postgresql.conf" -ErrorAction Stop
if ((Get-Service -Name $service).Status -eq 'Running') { Restart-Service -Name $service } else { Start-Service -Name $service }
```

The operator subsequently approved local HBA restrictions and provisioning only. No migration is authorized.

## Local provisioning on 25 December 2026

The approved dedicated Windows installation already has PostgreSQL 17.12. The verified private backup under LocalAppData/GreenFuel/local-pg17-backups/pre-hba-20261225-155612 contains the loopback configuration immediately before HBA isolation. The only HBA change was prepending the following block above the original SCRAM rules. Windows applied it to new connections. Eight connection attempts targeting the opposite database were explicitly rejected (four logins over both IP families).

```text
# GreenFuel local development and test isolation
local greenfuel_dev greenfuel_dev_app,greenfuel_dev_migrator scram-sha-256
host greenfuel_dev greenfuel_dev_app,greenfuel_dev_migrator 127.0.0.1/32 scram-sha-256
host greenfuel_dev greenfuel_dev_app,greenfuel_dev_migrator ::1/128 scram-sha-256
local greenfuel_test greenfuel_test_app,greenfuel_test_migrator scram-sha-256
host greenfuel_test greenfuel_test_app,greenfuel_test_migrator 127.0.0.1/32 scram-sha-256
host greenfuel_test greenfuel_test_app,greenfuel_test_migrator ::1/128 scram-sha-256
local all greenfuel_dev_app,greenfuel_dev_migrator,greenfuel_test_app,greenfuel_test_migrator reject
host all greenfuel_dev_app,greenfuel_dev_migrator,greenfuel_test_app,greenfuel_test_migrator 0.0.0.0/0 reject
host all greenfuel_dev_app,greenfuel_dev_migrator,greenfuel_test_app,greenfuel_test_migrator ::/0 reject
```

Use [provision-local.sql](../scripts/provision-local.sql) once on the verified empty cluster only. First confirm the exact HBA block, backups, service, listener ownership and absence of other workloads. From the repository root in local Windows PowerShell run

```powershell
& 'C:\Program Files\PostgreSQL\17\bin\psql.exe' -X -W -h 127.0.0.1 -p 5432 -U postgres -d postgres -f .\scripts\provision-local.sql
$LASTEXITCODE
```

Use the local postgres password at connection prompts. Store four distinct generated passwords privately and enter them only at the named role prompts. The script checks the local target, workload, inventory and configuration. It creates two non-login owners, two migrators with corresponding owner membership and two restricted runtime roles. Database creation cannot be rolled back as a unit. Logins remain disabled until all four SCRAM verifiers pass and the final transaction commits. On any error stop and inventory partial objects. Never blindly repeat, drop databases or relax HBA.

After completion and exit 0, close other clients and run `.\scripts\check-local-roles.ps1` from the same directory before migration. Expect four authenticated passes for database ownership, connection isolation, schema privileges and empty public tables. This check uses each role's own password. Retain the HBA restrictions while roles exist. Restoring the pre-HBA backup removes that isolation and requires a separate safety review.
