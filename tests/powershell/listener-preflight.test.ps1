#Requires -Version 5.1
# The child process simulates native psql output. No database, network or service access.
if ($args[0] -eq 'fixture') {
    switch ($args[1]) {
        'ok' {
            if ($args[2] -eq '-At' -and $args[3] -eq '-c' -and $args[4] -match ' AND current_setting') { 't'; exit 0 }
            if ($args[2] -ne '-qAt' -or $args[3] -ne '-c' -or $args[4] -notmatch 'pg_hba_file_rules') { exit 1 }
            't|t|t|t|t|t|t'; exit 0
        }
        'auth' { [Console]::Error.WriteLine('FATAL: password authentication failed'); exit 2 }
        'connection' { exit 2 }
        'sql' { [Console]::Error.WriteLine('ERROR: denied'); exit 1 }
        'script' { exit 3 }
        'client' { 't|t|t|t|t|t|t'; exit 1 }
        'empty' { exit 0 }
        'extra' { 't|t|t|t|t|t|t'; 'unexpected'; exit 0 }
        'duplicate' { 't|t|t|t|t|t|t'; 't|t|t|t|t|t|t'; exit 0 }
        'warning' { [Console]::Error.WriteLine('WARNING: unexpected'); 't|t|t|t|t|t|t'; exit 0 }
        'false' { 't|t|t|f|t|t|t'; exit 0 }
    }
    exit 99
}
$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot '..\..\scripts'
. "$root\listener-preflight.ps1"
$errors = $null
$tokens = $null
[void][Management.Automation.Language.Parser]::ParseFile((Resolve-Path "$root\secure-local-listener.ps1").Path,[ref]$tokens,[ref]$errors)
if ($errors.Count) { throw 'Main script syntax error' }

function Assert-Refusal([scriptblock]$Case,[string]$Expected) {
    try { & $Case 6>$null } catch {
        if ($_.Exception.Message -notmatch $Expected) { throw }
        return
    }
    throw "Missing refusal for $Expected"
}
function Invoke-Fixture([string]$Mode) {
    Invoke-ListenerChecks -Executable "$PSHOME\powershell.exe" -ClientArgs @('-NoProfile','-NonInteractive','-File',$PSCommandPath,'fixture',$Mode) -CompareOriginal
}
$names = @( (Get-ListenerChecks).Keys )
if ($names.Count -ne 7) { throw 'Missing SQL checks' }
foreach ($index in 0..6) {
    $fields = @('t') * 7
    $fields[$index] = 'f'
    Assert-Refusal { Assert-ListenerChecks -Row ($fields -join '|') -Names $names } $names[$index]
}
foreach ($row in @('','t','t|t|t|t|t|t','t|t|t|t|t|t|t|t','t|t|t|t|t|t|T','t|t|t|t|t|t|t ','t|t|t||t|t|t')) {
    Assert-Refusal { Assert-ListenerChecks -Row $row -Names $names } 'Unexpected psql output'
}
$loop = [pscustomobject]@{State='Listen';OwningProcess=42;LocalAddress='127.0.0.1'}
$wild = [pscustomobject]@{State='Listen';OwningProcess=42;LocalAddress='::'}
$other = [pscustomobject]@{State='Listen';OwningProcess=21;LocalAddress='::1'}
$busy = [pscustomobject]@{State='Established';OwningProcess=43;LocalAddress='::1'}
Assert-ListenerSockets @($loop,$wild) 42
Assert-ListenerSockets @($loop) 42 -AfterRestart
Assert-Refusal { Assert-ListenerSockets @() 42 } 'Missing listener'
Assert-Refusal { Assert-ListenerSockets @($loop,$other) 42 } 'port owner'
Assert-Refusal { Assert-ListenerSockets @($loop,$busy) 42 } 'Established'
Assert-Refusal { Assert-ListenerSockets @($loop,$wild) 42 -AfterRestart } 'non-loopback'
Assert-Refusal { Assert-ListenerSockets @($loop) 21 -AfterRestart } 'port owner'
Invoke-Fixture ok
foreach ($item in @{
    auth='authentication or HBA';connection='connection failed';sql='SQL execution';script='SQL execution'
    client='client failure';empty='Unexpected psql output';extra='Unexpected psql output'
    duplicate='stdout rows 2';warning='diagnostic records 1';false='SQL safety checks failed.*NoOtherClients'
}.GetEnumerator()) {
    Assert-Refusal { Invoke-Fixture $item.Key } $item.Value
}
Write-Host "Listener regression suite passed on $($PSVersionTable.PSVersion)"
