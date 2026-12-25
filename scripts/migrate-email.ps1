#Requires -Version 5.1
param([Parameter(Mandatory)][ValidateSet('test','development')]$Stage,
      [Parameter(Mandatory)][ValidateSet('Migrate','Verify')]$Operation)
$ErrorActionPreference='Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$db=if($Stage -eq 'test'){'greenfuel_test'}else{'greenfuel_dev'}
$role=$db+'_migrator'
$app=$db+'_app'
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
    if($Operation -eq 'Migrate'){
        Invoke-LocalSql $role "SELECT $target AND (SELECT count(*)=1 AND bool_and(migration_name='0001_employee_access' AND finished_at IS NOT NULL AND rolled_back_at IS NULL) FROM _prisma_migrations) AND to_regclass('public.email_delivery') IS NULL AND (SELECT count(*)=8 FROM pg_tables WHERE schemaname='public' AND tableowner=current_user AND tablename<>'_prisma_migrations')"
        $files=@(Get-ChildItem prisma/migrations -Directory)
        if($files.Count -ne 2 -or ($files.Name -join ',') -cne '0001_employee_access,0002_employee_email_outbox'){throw 'Unexpected migration list'}
        $env:LOCAL_MIGRATION_URL="postgresql://$role"+':'+[Uri]::EscapeDataString($env:PGPASSWORD)+"@127.0.0.1:5432/$db"
        $env:PGPASSWORD=$null
        $env:CONFIRM_LOCAL_MIGRATION=$db
        try {
            & npx.cmd --no-install prisma migrate deploy --config prisma.local.config.ts
            if($LASTEXITCODE -ne 0){throw 'Migration failed'}
        } finally {
            $env:CONFIRM_LOCAL_MIGRATION=$null
            $env:PGPASSWORD=[Uri]::UnescapeDataString(([uri]$env:LOCAL_MIGRATION_URL).UserInfo.Substring($role.Length+1))
            $env:LOCAL_MIGRATION_URL=$null
        }
    }
    Invoke-LocalSql $role "SELECT $target AND (SELECT count(*)=2 AND bool_and(finished_at IS NOT NULL AND rolled_back_at IS NULL) FROM _prisma_migrations) AND EXISTS(SELECT FROM _prisma_migrations WHERE migration_name='0002_employee_email_outbox') AND EXISTS(SELECT FROM pg_tables WHERE schemaname='public' AND tablename='email_delivery' AND tableowner=current_user) AND (SELECT count(*)=2 FROM pg_indexes WHERE schemaname='public' AND tablename='email_delivery' AND indexdef LIKE '% WHERE %') AND EXISTS(SELECT FROM information_schema.columns WHERE table_name='app_user' AND column_name='email' AND is_nullable='YES')"
    Invoke-LocalSql $role "GRANT SELECT,INSERT,UPDATE(status,attempts,next_attempt_at,lease_id,lease_until,sent_at,last_error,provider_id) ON email_delivery TO $app; SELECT true"
    $env:PGPASSWORD=Read-LocalSecret $app
    Invoke-LocalSql $app "SELECT current_database()='$db' AND current_user='$app' AND has_table_privilege('email_delivery','INSERT') AND has_table_privilege('email_delivery','SELECT') AND has_column_privilege('email_delivery','lease_id','UPDATE') AND NOT has_column_privilege('email_delivery','recipient_id','UPDATE') AND NOT has_table_privilege('email_delivery','DELETE,TRUNCATE') AND has_column_privilege('app_user','email','SELECT') AND NOT has_column_privilege('app_user','email','UPDATE')"
    Write-Host "PASS $db migration history, email schema, lease indexes and restricted runtime grants"
} finally {
    $env:PGPASSWORD=$null
    $env:LOCAL_MIGRATION_URL=$null
    $env:CONFIRM_LOCAL_MIGRATION=$null
    $env:CRM_ENV=$null
}