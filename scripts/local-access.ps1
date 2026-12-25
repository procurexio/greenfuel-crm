#Requires -Version 5.1
param([Parameter(Mandatory)][ValidateSet('test','development')]$Stage,
      [Parameter(Mandatory)][ValidateSet('Migrate','Verify','Bootstrap','CheckAdmin')]$Operation)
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
    if($Operation -in 'Bootstrap','CheckAdmin'){
        if($Stage -ne 'development'){throw 'Development only'}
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
        return
    }
    if($Operation -eq 'Migrate'){
        Invoke-LocalSql $role "SELECT $target AND NOT EXISTS(SELECT FROM pg_class WHERE relnamespace='public'::regnamespace)"
        $files=@(Get-ChildItem prisma/migrations -Directory)
        if($files.Count -ne 1 -or $files[0].Name -cne '0001_employee_access'){throw 'Unexpected migration list'}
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
    $schema=@"
SELECT $target
 AND (SELECT count(*)=1 AND bool_and(migration_name='0001_employee_access' AND finished_at IS NOT NULL AND rolled_back_at IS NULL) FROM _prisma_migrations)
 AND (SELECT count(*)=8 FROM pg_tables WHERE schemaname='public' AND tableowner=current_user AND tablename IN ('plant','zone','state','app_user','auth_session','membership','setting','audit_event'))
 AND (SELECT count(*)=9 FROM pg_constraint WHERE connamespace='public'::regnamespace AND contype='p')
 AND (SELECT count(*)=9 FROM pg_constraint WHERE connamespace='public'::regnamespace AND contype='f' AND convalidated)
 AND (SELECT count(*)=8 FROM pg_constraint WHERE connamespace='public'::regnamespace AND contype='c' AND convalidated)
 AND EXISTS(SELECT FROM pg_constraint WHERE conrelid='membership'::regclass AND conname='membership_scope')
 AND (SELECT count(*)=17 FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid WHERE relnamespace='public'::regnamespace AND indisunique AND indisvalid)
 AND (SELECT count(*)=2 FROM pg_indexes WHERE schemaname='public' AND indexname IN ('one_global_grant','one_plant_grant') AND indexdef LIKE '% WHERE %')
 AND (SELECT count(*)=6 FROM pg_trigger WHERE tgenabled='O' AND tgrelid IN ('app_user'::regclass,'membership'::regclass) AND tgname IN ('guard_global_grant','lock_global_grants','lock_account_state','preserve_admin_membership','preserve_admin_account','revoke_access'))
 AND NOT EXISTS(SELECT FROM app_user) AND NOT EXISTS(SELECT FROM plant);
"@
    Invoke-LocalSql $role $schema
    Write-Host "PASS $db migration history, ownership, keys, indexes, checks, triggers and empty fixture"
    Invoke-LocalSql $role "BEGIN; GRANT USAGE ON SCHEMA public TO $app; GRANT SELECT ON plant,app_user,membership,auth_session TO $app; GRANT INSERT ON app_user,membership,auth_session,audit_event TO $app; GRANT UPDATE(active) ON app_user TO $app; GRANT UPDATE(revoked_at) ON auth_session TO $app; GRANT SELECT(id) ON audit_event TO $app; COMMIT; SELECT true"
    $env:PGPASSWORD=Read-LocalSecret $app
    Invoke-LocalSql $app "SELECT current_user='$app' AND current_database()='$db' AND NOT has_schema_privilege('public','CREATE') AND NOT has_table_privilege('audit_event','UPDATE,DELETE,TRUNCATE,SELECT') AND has_column_privilege('audit_event','id','SELECT') AND has_table_privilege('audit_event','INSERT') AND has_column_privilege('app_user','active','UPDATE') AND NOT has_column_privilege('app_user','password_hash','UPDATE') AND has_column_privilege('auth_session','revoked_at','UPDATE') AND NOT EXISTS(SELECT FROM app_user) AND NOT EXISTS(SELECT FROM plant)"
    Write-Host "PASS $app restricted grants"
    if($Stage -eq 'development'){
        & git check-ignore --quiet .env.local
        if($LASTEXITCODE){throw 'Environment file must be ignored'}
        $address="postgresql://$app"+':'+[Uri]::EscapeDataString($env:PGPASSWORD)+"@127.0.0.1:5432/$db"
        $file=[IO.File]::Open((Join-Path $PWD '.env.local'),[IO.FileMode]::CreateNew)
        try {
            $bytes=[Text.Encoding]::ASCII.GetBytes("CRM_ENV=development`r`nDATABASE_URL=$address`r`n")
            $file.Write($bytes,0,$bytes.Length)
        } finally { $file.Dispose() }
        Write-Host 'Created ignored .env.local'
    }
} finally {
    $env:PGPASSWORD=$null
    $env:LOCAL_MIGRATION_URL=$null
    $env:CONFIRM_LOCAL_MIGRATION=$null
    $env:CRM_ENV=$null
}
