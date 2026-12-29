#Requires -Version 5.1
# Brings a local database to the newest migration from any earlier point, then applies and checks
# the restricted runtime grants. The grant list has one source: deployment/windows/grants.sql.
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
function Invoke-LocalSql([string]$Login,[string]$Sql,[string]$Problem) {
    $rows=@(& $psql -X -w -h 127.0.0.1 -p 5432 -U $Login -d $db -v ON_ERROR_STOP=1 -qAt -c $Sql)
    $exitCode=$LASTEXITCODE
    if($exitCode -ne 0 -or $rows.Count -ne 1 -or $rows[0] -cne 't'){throw "$Problem Stop and review."}
}
$names=@(Get-ChildItem prisma/migrations -Directory | Sort-Object Name | ForEach-Object Name)
if(!$names.Count -or ($names | Where-Object {$_ -cnotmatch '^\d{4}_[a-z_]+$'})){throw 'Unexpected migration folder name'}
$list=($names | ForEach-Object {"'$_'"}) -join ','
$newest=$names[-1]
$text=[IO.File]::ReadAllText((Join-Path $PWD 'deployment/windows/grants.sql'))
$found=[regex]::Match($text,'(?s)\nBEGIN;(.*?)\nCOMMIT;')
if(!$found.Success){throw 'Grant list not found'}
$grants=$found.Groups[1].Value.Replace('greenfuel_prod_app',$app)
if($grants -match 'greenfuel_prod|"'){throw 'Unexpected grant list'}
try {
    $env:CRM_ENV=$Stage
    $env:PGPASSWORD=Read-LocalSecret $role
    Invoke-LocalSql $role "SELECT current_database()='$db' AND current_user='$role' AND inet_server_addr()='127.0.0.1' AND inet_server_port()=5432 AND pg_has_role('$($db)_owner','MEMBER') AND has_schema_privilege('public','CREATE')" 'This is not the expected local database.'
    if($Operation -eq 'Migrate'){
        $env:LOCAL_MIGRATION_URL="postgresql://$role"+':'+[Uri]::EscapeDataString($env:PGPASSWORD)+"@127.0.0.1:5432/$db"
        $env:PGPASSWORD=$null
        $env:CONFIRM_LOCAL_MIGRATION=$db
        try {
            & npx.cmd --no-install prisma migrate deploy --config prisma.local.config.ts
            if($LASTEXITCODE -ne 0){throw 'Migration failed. Stop and review.'}
        } finally {
            $env:CONFIRM_LOCAL_MIGRATION=$null
            $env:PGPASSWORD=[Uri]::UnescapeDataString(([uri]$env:LOCAL_MIGRATION_URL).UserInfo.Substring($role.Length+1))
            $env:LOCAL_MIGRATION_URL=$null
        }
        Invoke-LocalSql $role "BEGIN; GRANT USAGE ON SCHEMA public TO $app; $grants COMMIT; SELECT true" 'Grants were not applied.'
    }
    Invoke-LocalSql $role "SELECT count(*)=$($names.Count) AND bool_and(migration_name IN ($list) AND finished_at IS NOT NULL AND rolled_back_at IS NULL) FROM public._prisma_migrations" 'Migration history does not match this folder.'
    $admin=@(& $psql -X -w -h 127.0.0.1 -p 5432 -U $role -d $db -v ON_ERROR_STOP=1 -qAt -c "SELECT CASE WHEN NOT EXISTS(SELECT FROM app_user) THEN 'empty' WHEN count(*)=0 THEN 'none' WHEN count(u.email)=0 THEN 'email' ELSE 'ready' END FROM app_user u JOIN membership m ON m.user_id=u.id WHERE u.active AND m.role='APPLICATION_ADMIN' AND m.ended_at IS NULL")
    if($LASTEXITCODE -ne 0 -or $admin.Count -ne 1){throw 'The administrator could not be checked. Stop and review.'}
    Write-Host "Migrations and grants are in place. The next password belongs to a different login."
    $env:PGPASSWORD=Read-LocalSecret $app
    $never=@('app_user.password_hash','app_user.created_at','membership.role','password_link.used_at','audit_event.action','case_photo.file','case_note.body','complaint_rating.score','customer_message.address','sign_in_code.code_digest','app_error.place') | ForEach-Object {$t,$c=$_.Split('.'); "NOT has_column_privilege('public.$t','$c','UPDATE')"}
    $keep=@('app_user','audit_event','complaint','complaint_decision','case_photo','case_note','notice','password_link','customer_message','complaint_rating','sign_in_code','app_error') | ForEach-Object {"has_table_privilege('public.$_','SELECT') AND has_table_privilege('public.$_','INSERT') AND NOT has_table_privilege('public.$_','DELETE,TRUNCATE')"}
    $may=@("has_column_privilege('public.notice','read_at','UPDATE')","has_column_privilege('public.password_link','voided_at','UPDATE')","has_function_privilege('public.change_own_password(text,text,text)','EXECUTE')","has_function_privilege('public.redeem_password_link(text,text)','EXECUTE')")
    Invoke-LocalSql $app ("SELECT current_database()='$db' AND current_user='$app' AND NOT has_schema_privilege('public','CREATE') AND "+(($never+$keep+$may) -join ' AND ')) 'Wrong password for the runtime login, or unexpected grants. Run Verify again.'
    Write-Host "PASS $db through $newest with restricted grants"
    # Last step of the setup: the one administrator, who then invites everybody else in the CRM.
    $next=@{empty='Bootstrap';email='AdminEmail'}[$admin[0]]
} finally {
    $env:PGPASSWORD=$null
    $env:LOCAL_MIGRATION_URL=$null
    $env:CONFIRM_LOCAL_MIGRATION=$null
    $env:CRM_ENV=$null
}
if($admin[0] -eq 'ready'){
    Write-Host 'The Application Administrator is ready. Next: npm run dev, then sign in.'
} elseif($admin[0] -eq 'none'){
    Write-Host 'There are employees but no active administrator. See docs/ADMINISTRATOR.md.'
} elseif($Operation -eq 'Migrate' -and $Stage -eq 'development'){
    Write-Host "Now the Application Administrator ($next)."
    & (Join-Path $PSScriptRoot 'local-access.ps1') -Stage $Stage -Operation $next
} else {
    # The test suite creates its own administrator on an empty test database.
    Write-Host "When you need an administrator here: scripts\local-access.ps1 -Stage $Stage -Operation $next"
}
