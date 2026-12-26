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
        Write-Host "Checking local target, ownership and nine completed migrations through 0009_field_visits"
        Invoke-LocalSql $role "SELECT $target AND (SELECT count(*)=9 AND bool_and(migration_name IN ('0001_employee_access','0002_employee_email_outbox','0003_geography_audit','0004_contacts','0005_catalog','0006_units','0007_complaints','0008_assignments','0009_field_visits') AND finished_at IS NOT NULL AND rolled_back_at IS NULL) FROM public._prisma_migrations) AND (SELECT count(*)=4 FROM pg_tables WHERE schemaname='public' AND tableowner=current_user AND tablename IN ('state','plant','audit_event','field_visit'))"
        $files=@(Get-ChildItem prisma/migrations -Directory | Sort-Object Name)
        if(($files.Name -join ',') -cne '0001_employee_access,0002_employee_email_outbox,0003_geography_audit,0004_contacts,0005_catalog,0006_units,0007_complaints,0008_assignments,0009_field_visits,0010_rtp'){throw 'Unexpected migration list'}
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
    Invoke-LocalSql $role "SELECT $target AND (SELECT count(*)=10 AND bool_and(finished_at IS NOT NULL AND rolled_back_at IS NULL) AND bool_or(migration_name='0010_rtp') FROM public._prisma_migrations) AND EXISTS(SELECT FROM pg_tables WHERE schemaname='public' AND tableowner=current_user AND tablename='rtp_request') AND EXISTS(SELECT FROM pg_constraint WHERE conrelid=to_regclass('public.rtp_request') AND confrelid=to_regclass('public.field_visit') AND convalidated AND contype='f') AND to_regclass('public.rtp_one_pending') IS NOT NULL"
    if($Operation -eq 'Migrate'){
        Invoke-LocalSql $role "GRANT SELECT,INSERT,UPDATE(status,decided_by,decided_at,decision_notes) ON public.rtp_request TO $app; SELECT true"
    }
    $env:PGPASSWORD=Read-LocalSecret $app
    Invoke-LocalSql $app "SELECT current_database()='$db' AND current_user='$app' AND has_table_privilege('public.rtp_request','SELECT') AND has_table_privilege('public.rtp_request','INSERT') AND NOT has_table_privilege('public.rtp_request','DELETE,TRUNCATE') AND bool_and(has_column_privilege('public.rtp_request',attname,'UPDATE')=(attname IN ('status','decided_by','decided_at','decision_notes'))) FROM pg_attribute WHERE attrelid='public.rtp_request'::regclass AND attnum>0 AND NOT attisdropped"
    Write-Host "PASS $db RTP migration and restricted grants"
} finally {
    $env:PGPASSWORD=$null
    $env:LOCAL_MIGRATION_URL=$null
    $env:CONFIRM_LOCAL_MIGRATION=$null
    $env:CRM_ENV=$null
}
