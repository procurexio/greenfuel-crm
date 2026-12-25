#Requires -Version 5.1
# Read-only acceptance for the four provisioned logins.
$ErrorActionPreference = 'Stop'
$pg = 'C:\Program Files\PostgreSQL\17'
$service = Get-CimInstance Win32_Service -Filter "Name='postgresql-x64-17'"
$master = [int](Get-Content "$pg\data\postmaster.pid" -First 1)
if ($service.State -ne 'Running' -or !$service.PathName.Contains("$pg\data") -or
    (Get-CimInstance Win32_Process -Filter "ProcessId=$master").ParentProcessId -ne $service.ProcessId) {
    throw 'Unexpected local instance.'
}
. "$PSScriptRoot\listener-preflight.ps1"
Assert-ListenerSockets @(Get-NetTCPConnection -LocalPort 5432 -ErrorAction Stop) $master -AfterRestart
foreach ($stage in 'dev','test') {
    $db = "greenfuel_$stage"
    $other = if ($stage -eq 'dev') { 'greenfuel_test' } else { 'greenfuel_dev' }
    foreach ($kind in 'app','migrator') {
        $role = "${db}_$kind"
        $privileged = if ($kind -eq 'migrator') { 'true' } else { 'false' }
        Write-Host "Enter the local password for $role"
        $sql = @"
SELECT current_database()='$db' AND current_user='$role'
 AND inet_server_addr()='127.0.0.1' AND inet_server_port()=5432
 AND pg_get_userbyid(datdba)='${db}_owner'
 AND NOT has_database_privilege('$other','CONNECT')
 AND has_database_privilege('$db','CREATE')=$privileged
 AND has_schema_privilege('public','USAGE')
 AND has_schema_privilege('public','CREATE')=$privileged
 AND pg_has_role('${db}_owner','MEMBER')=$privileged
 AND NOT pg_has_role('${other}_owner','MEMBER')
 AND NOT EXISTS (SELECT FROM pg_tables WHERE schemaname='public')
 FROM pg_database WHERE datname=current_database();
"@
        $client = @('-X','-W','-h','127.0.0.1','-p','5432','-U',$role,'-d',$db,'-v','ON_ERROR_STOP=1')
        $result = Invoke-ListenerQuery -Executable "$pg\bin\psql.exe" -ClientArgs $client -Sql $sql
        if ($result -cne 't') { throw "Unexpected grants, target or schema for $role." }
        Write-Host "PASS $role"
    }
}
