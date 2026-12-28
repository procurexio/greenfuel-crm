#Requires -Version 5.1
param([Parameter(Mandatory)][ValidateSet('development')]$Stage,
      [Parameter(Mandatory)][ValidateSet('Bootstrap','CheckAdmin')]$Operation)
$ErrorActionPreference='Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$db='greenfuel_dev'
$role=$db+'_migrator'
$psql='C:\Program Files\PostgreSQL\17\bin\psql.exe'
if ($env:PRODUCTION_DATABASE_URL -or $env:CRM_DATABASE_HOST -or $env:DATABASE_URL -or $env:TEST_DATABASE_URL -or $env:PGOPTIONS -or $env:PGSERVICE -or $env:NODE_ENV -eq 'production'){throw 'Use a clean local PowerShell process.'}
function Read-LocalSecret([string]$Name) {
    $secure=Read-Host "Password for $Name" -AsSecureString
    if(!$secure.Length){throw 'Empty password'}
    return [Net.NetworkCredential]::new('', $secure).Password
}
function Invoke-LocalSql([string]$Login,[string]$Sql) {
    $rows=@(& $psql -X -w -h 127.0.0.1 -p 5432 -U $Login -d $db -v ON_ERROR_STOP=1 -qAt -c $Sql)
    $exitCode=$LASTEXITCODE
    if($exitCode -ne 0 -or $rows.Count -ne 1 -or $rows[0] -cne 't'){throw 'Local database check failed. Stop and review.'}
}
try {
    $env:CRM_ENV=$Stage
    $env:PGPASSWORD=Read-LocalSecret $role
    $target="current_database()='$db' AND current_user='$role' AND inet_server_addr()='127.0.0.1' AND inet_server_port()=5432 AND pg_has_role('$($db)_owner','MEMBER') AND has_schema_privilege('public','CREATE')"
    if($Operation -eq 'Bootstrap'){
        Invoke-LocalSql $role "SELECT $target AND NOT EXISTS(SELECT FROM app_user)"
        $env:CONFIRM_LOCAL_MIGRATION=$null
        & npm.cmd run prisma:generate
        if($LASTEXITCODE){throw 'Generation failed'}
        $env:LOCAL_MIGRATION_URL="postgresql://$role"+':'+[Uri]::EscapeDataString($env:PGPASSWORD)+"@127.0.0.1:5432/$db"
        & npm.cmd run bootstrap:local -- development
        if($LASTEXITCODE){throw 'Bootstrap failed'}
        $env:LOCAL_MIGRATION_URL=$null
    }
    Invoke-LocalSql $role "SELECT $target AND (SELECT count(*) FROM app_user)=1 AND (SELECT count(*) FROM app_user u JOIN membership m ON m.user_id=u.id JOIN audit_event a ON a.subject_id=u.id WHERE u.active AND split_part(u.password_hash,chr(36),1)='scrypt-v1' AND m.role='APPLICATION_ADMIN' AND m.plant_id IS NULL AND m.ended_at IS NULL AND a.action='administrator.bootstrap')=1"
    Write-Host 'PASS one active global administrator, scrypt and bootstrap audit'
} finally {
    $env:PGPASSWORD=$null
    $env:LOCAL_MIGRATION_URL=$null
    $env:CONFIRM_LOCAL_MIGRATION=$null
    $env:CRM_ENV=$null
}
