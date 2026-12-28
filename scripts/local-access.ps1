#Requires -Version 5.1
# The accounts above the plants, on this PC. They exist only through this script, never through the CRM.
#   Bootstrap          creates the one Application Administrator on an empty database, with their email
#   AdminEmail         changes where the administrator's sign-in codes go
#   AdminPassword      sets a new password for the administrator
#   AddDeveloper       adds a developer
#   DeveloperPassword  sets a new password for a developer
#   RemoveDeveloper    ends a developer's access
#   CheckAdmin         checks that there is exactly one administrator, with an email
param([Parameter(Mandatory)][ValidateSet('test','development')]$Stage,
      [Parameter(Mandatory)][ValidateSet('Bootstrap','AdminEmail','AdminPassword','AddDeveloper','DeveloperPassword','RemoveDeveloper','CheckAdmin')]$Operation)
$ErrorActionPreference='Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$db=if($Stage -eq 'test'){'greenfuel_test'}else{'greenfuel_dev'}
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
    if($Operation -ne 'CheckAdmin'){
        Invoke-LocalSql $role "SELECT $target"
        $env:CONFIRM_LOCAL_MIGRATION=$null
        & npm.cmd run prisma:generate
        if($LASTEXITCODE){throw 'Generation failed'}
        $env:LOCAL_MIGRATION_URL="postgresql://$role"+':'+[Uri]::EscapeDataString($env:PGPASSWORD)+"@127.0.0.1:5432/$db"
        $name=@{Bootstrap='bootstrap';AdminEmail='admin-email';AdminPassword='admin-password';AddDeveloper='add-developer';DeveloperPassword='developer-password';RemoveDeveloper='remove-developer'}[$Operation]
        & npm.cmd run --silent accounts:local -- $Stage $name
        if($LASTEXITCODE){throw 'Nothing was changed. Read the message above.'}
        $env:LOCAL_MIGRATION_URL=$null
    }
    if($Operation -in 'Bootstrap','AdminEmail','CheckAdmin'){
        Invoke-LocalSql $role "SELECT $target AND (SELECT count(*) FROM app_user u JOIN membership m ON m.user_id=u.id WHERE u.active AND u.email IS NOT NULL AND split_part(u.password_hash,chr(36),1)='scrypt-v1' AND m.role='APPLICATION_ADMIN' AND m.plant_id IS NULL AND m.ended_at IS NULL)=1"
        Write-Host 'PASS one active Application Administrator with an email address'
    }
} finally {
    $env:PGPASSWORD=$null
    $env:LOCAL_MIGRATION_URL=$null
    $env:CONFIRM_LOCAL_MIGRATION=$null
    $env:CRM_ENV=$null
}
