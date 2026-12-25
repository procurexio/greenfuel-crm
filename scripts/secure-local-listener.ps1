#Requires -Version 5.1
#Requires -RunAsAdministrator
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateSet('development')][string]$Environment,
    [Parameter(Mandatory)][ValidatePattern('^\d{8}-\d{6}$')][string]$BackupId
)
$ErrorActionPreference = 'Stop'
$pg = 'C:\Program Files\PostgreSQL\17'
$data = Join-Path $pg 'data'
$conf = Join-Path $data 'postgresql.conf'
$backup = Join-Path $env:LOCALAPPDATA "GreenFuel\local-pg17-backups\$BackupId"
$service = 'postgresql-x64-17'
$svc = Get-CimInstance Win32_Service -Filter "Name='postgresql-x64-17'"
if ($Environment -ne 'development' -or $svc.State -ne 'Running' -or !$svc.PathName.Contains($data)) {
    throw 'Unexpected local installation or service state.'
}
$master = [int](Get-Content -LiteralPath "$data\postmaster.pid" -First 1)
if ((Get-CimInstance Win32_Process -Filter "ProcessId=$master").ParentProcessId -ne $svc.ProcessId) {
    throw 'Service does not own this instance.'
}
function Assert-LocalBackup {
    foreach ($name in 'postgresql.conf','postgresql.auto.conf','pg_hba.conf') {
        if ((Get-FileHash -LiteralPath "$data\$name").Hash -ne (Get-FileHash -LiteralPath "$backup\$name").Hash) {
            throw 'Configuration changed since local backup. Review again.'
        }
    }
}
Assert-LocalBackup
$encoding = [Text.Encoding]::GetEncoding(28591) # Round-trip every byte outside the ASCII edit.
$original = [IO.File]::ReadAllText($conf, $encoding)
$pattern = "(?m)^([ \t]*listen_addresses[ \t]*=[ \t]*)'\*'(?=[ \t]*(?:#.*)?\r?$)"
if ([regex]::Matches($original,$pattern).Count -ne 1) { throw 'Expected one wildcard directive.' }
$updated = [regex]::Replace($original,$pattern,('$1' + "'localhost'"))
if ((Read-Host 'Dedicated LOCAL development PC only. Type LOCAL-RESTART to continue') -cne 'LOCAL-RESTART') { throw 'Cancelled.' }
$check = @"
SELECT lower(replace(current_setting('data_directory'),chr(92),'/')) = 'c:/program files/postgresql/17/data'
 AND current_setting('listen_addresses') = '*'
 AND current_setting('password_encryption') = 'scram-sha-256'
 AND NOT EXISTS (SELECT FROM pg_stat_activity WHERE backend_type='client backend' AND pid<>pg_backend_pid())
 AND NOT EXISTS (SELECT FROM pg_database WHERE NOT datistemplate AND datname<>'postgres')
 AND NOT EXISTS (SELECT FROM pg_file_settings WHERE error IS NOT NULL)
 AND NOT EXISTS (SELECT FROM pg_hba_file_rules WHERE error IS NOT NULL OR auth_method IS DISTINCT FROM 'scram-sha-256');
"@
$clientArgs = @('-X','-W','-h','127.0.0.1','-p','5432','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1')
$quiet = & "$pg\bin\psql.exe" @clientArgs -At -c $check
if ($LASTEXITCODE -ne 0 -or $quiet -ne 't') { throw 'Authenticated preflight failed. No changes made.' }
Assert-LocalBackup
$connections = @(Get-NetTCPConnection -LocalPort 5432)
if (!($connections | Where-Object { $_.State -eq 'Listen' -and $_.OwningProcess -eq $master }) -or
    ($connections | Where-Object State -eq 'Established')) { throw 'Port ownership or workload changed.' }
try {
    [IO.File]::WriteAllText($conf,$updated,$encoding)
    Restart-Service -Name $service
    $listeners = @(Get-NetTCPConnection -State Listen -LocalPort 5432)
    if (!$listeners.Count -or ($listeners | Where-Object { $_.LocalAddress -notin '127.0.0.1','::1' })) {
        throw 'Unexpected listener.'
    }
    & "$pg\bin\pg_isready.exe" -h 127.0.0.1 -p 5432 -U postgres -d postgres -t 10
    if ($LASTEXITCODE -ne 0) { throw 'Not ready.' }
} catch {
    if ([IO.File]::ReadAllText($conf,$encoding) -ceq $updated) {
        [IO.File]::WriteAllText($conf,$original,$encoding)
        if ((Get-Service -Name $service).Status -eq 'Running') { Restart-Service -Name $service }
        else { Start-Service -Name $service }
        Write-Warning 'Restored previous configuration. Verify service state.'
    }
    throw
}
Get-Service -Name $service
$listeners | Select-Object LocalAddress,LocalPort,OwningProcess | Format-Table
& "$pg\bin\psql.exe" @clientArgs -c 'SHOW listen_addresses; SHOW password_encryption; SELECT inet_server_addr(),inet_server_port(); SELECT rule_number,auth_method,error IS NOT NULL AS invalid FROM pg_hba_file_rules;'
if ($LASTEXITCODE -ne 0) { throw 'Listener changed. Repeat authenticated verification before proceeding.' }
