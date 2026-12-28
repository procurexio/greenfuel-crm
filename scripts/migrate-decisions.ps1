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
        Write-Host "Checking local target, ownership and completed migrations through 0018_inspection or later"
        Invoke-LocalSql $role "SELECT $target AND (SELECT count(*) BETWEEN 18 AND 20 AND bool_and(migration_name IN ('0001_employee_access','0002_employee_email_outbox','0003_geography_audit','0004_contacts','0005_catalog','0006_units','0007_complaints','0008_assignments','0009_field_visits','0010_rtp','0011_returns','0012_repairs','0013_dispatch','0014_lifecycle','0015_dealer_intake','0016_escalations','0017_notifications','0018_inspection','0019_decisions','0020_own_password') AND finished_at IS NOT NULL AND rolled_back_at IS NULL) FROM public._prisma_migrations) AND (SELECT count(*)=4 FROM pg_tables WHERE schemaname='public' AND tableowner=current_user AND tablename IN ('state','plant','audit_event','field_visit'))"
        $files=@(Get-ChildItem prisma/migrations -Directory | Sort-Object Name)
        if(($files.Name -join ',') -cne '0001_employee_access,0002_employee_email_outbox,0003_geography_audit,0004_contacts,0005_catalog,0006_units,0007_complaints,0008_assignments,0009_field_visits,0010_rtp,0011_returns,0012_repairs,0013_dispatch,0014_lifecycle,0015_dealer_intake,0016_escalations,0017_notifications,0018_inspection,0019_decisions,0020_own_password'){throw 'Unexpected migration list'}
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
        Invoke-LocalSql $role "GRANT SELECT,INSERT ON public.complaint_decision TO $app; GRANT EXECUTE ON FUNCTION public.change_own_password(text,text,text) TO $app; SELECT true"
    }
    Invoke-LocalSql $role "SELECT $target AND (SELECT count(*)=20 AND bool_and(finished_at IS NOT NULL AND rolled_back_at IS NULL) AND bool_or(migration_name='0020_own_password') FROM public._prisma_migrations) AND (SELECT count(*)=2 FROM pg_tables WHERE schemaname='public' AND tableowner=current_user AND tablename IN ('mail_policy','email_delivery')) AND to_regclass('public.email_delivery_event_type_event_id_recipient_id_key') IS NOT NULL"
    Invoke-LocalSql $role "SELECT to_regclass('public.complaint_decision') IS NOT NULL AND EXISTS (SELECT FROM pg_constraint WHERE conrelid='public.closure_event'::regclass AND conname='closure_event_outcome_check' AND convalidated) AND EXISTS (SELECT FROM pg_constraint WHERE conrelid='public.complaint'::regclass AND conname='intake_verified' AND convalidated AND pg_get_constraintdef(oid) LIKE '%CLOSED%') AND EXISTS (SELECT FROM pg_trigger WHERE tgrelid='public.complaint'::regclass AND tgname='intake_links' AND tgenabled='O')"
    $env:PGPASSWORD=Read-LocalSecret $app
    Invoke-LocalSql $app "SELECT current_database()='$db' AND current_user='$app' AND has_table_privilege('public.mail_policy','SELECT') AND has_table_privilege('public.mail_policy','INSERT') AND has_column_privilege('public.mail_policy','enabled','UPDATE') AND has_column_privilege('public.email_delivery','last_attempt_at','UPDATE') AND NOT has_table_privilege('public.mail_policy','DELETE,TRUNCATE,UPDATE') AND has_table_privilege('public.complaint_decision','SELECT') AND has_table_privilege('public.complaint_decision','INSERT') AND NOT has_table_privilege('public.complaint_decision','UPDATE,DELETE,TRUNCATE') AND has_function_privilege('public.change_own_password(text,text,text)','EXECUTE') AND NOT has_column_privilege('public.app_user','password_hash','UPDATE')"
    Write-Host "PASS $db migrations through 0020_own_password and restricted grants"
} finally {
    $env:PGPASSWORD=$null
    $env:LOCAL_MIGRATION_URL=$null
    $env:CONFIRM_LOCAL_MIGRATION=$null
    $env:CRM_ENV=$null
}