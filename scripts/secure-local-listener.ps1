#Requires -Version 5.1
#Requires -RunAsAdministrator
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateSet('development')][string]$Environment,
    [Parameter(Mandatory)][ValidatePattern('^\d{8}-\d{6}$')][string]$BackupId,
    [switch]$PreflightOnly,
    [switch]$CompareOriginal
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'listener-preflight.ps1')
if ($CompareOriginal -and !$PreflightOnly) { throw 'Comparison requires -PreflightOnly.' }
$pg = 'C:\Program Files\PostgreSQL\17'
$data = Join-Path $pg 'data'
$conf = Join-Path $data 'postgresql.conf'
$backup = Join-Path $env:LOCALAPPDATA "GreenFuel\local-pg17-backups\$BackupId"
$service = 'postgresql-x64-17'
function Get-LocalMasterId {
    $svc = Get-CimInstance Win32_Service -Filter "Name='postgresql-x64-17'"
    if ($Environment -ne 'development' -or $svc.State -ne 'Running' -or !$svc.PathName.Contains($data)) {
        throw 'Unexpected local installation or service state.'
    }
    $master = [int](Get-Content -LiteralPath "$data\postmaster.pid" -First 1)
    if ((Get-CimInstance Win32_Process -Filter "ProcessId=$master").ParentProcessId -ne $svc.ProcessId) {
        throw 'Service does not own this instance.'
    }
    return $master
}
$master = Get-LocalMasterId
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
if (!$PreflightOnly -and (Read-Host 'Dedicated LOCAL development PC only. Type LOCAL-RESTART to continue') -cne 'LOCAL-RESTART') { throw 'Cancelled.' }
$clientArgs = @('-X','-W','-h','127.0.0.1','-p','5432','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1')
Invoke-ListenerChecks -Executable "$pg\bin\psql.exe" -ClientArgs $clientArgs -CompareOriginal:$CompareOriginal
Assert-LocalBackup
if ((Get-LocalMasterId) -ne $master) { throw 'Local PostgreSQL instance changed.' }
$connections = @(Get-NetTCPConnection -LocalPort 5432 -ErrorAction Stop)
Assert-ListenerSockets -Connections $connections -MasterId $master
if ($PreflightOnly) {
    Write-Host 'Read-only preflight passed. No configuration changes or restart.'
    return
}
try {
    [IO.File]::WriteAllText($conf,$updated,$encoding)
    Restart-Service -Name $service
    $newMaster = Get-LocalMasterId
    $listeners = @(Get-NetTCPConnection -LocalPort 5432 -ErrorAction Stop)
    Assert-ListenerSockets -Connections $listeners -MasterId $newMaster -AfterRestart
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
Write-Host 'Listener restarted. Re-enter the local password to verify the live settings.'
Invoke-ListenerChecks -Executable "$pg\bin\psql.exe" -ClientArgs $clientArgs -AfterRestart
