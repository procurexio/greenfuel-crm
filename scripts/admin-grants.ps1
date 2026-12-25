#Requires -Version 5.1
param([Parameter(Mandatory)][ValidateSet('test','development')]$Stage,[switch]$Employees)
$ErrorActionPreference='Stop'
$db=if($Stage -eq 'test'){'greenfuel_test'}else{'greenfuel_dev'}
$app=$db+'_app'
$owner=$db+'_migrator'
if($env:PGOPTIONS -or $env:PGSERVICE -or $env:PRODUCTION_DATABASE_URL){throw 'Clean local shell required'}
$grant="GRANT INSERT,UPDATE(code,name,active) ON plant TO $app; GRANT SELECT ON audit_event TO $app;"
$check="true"
if($Employees){
    $grant="GRANT UPDATE(display_name,login_key,email) ON app_user TO $app; GRANT UPDATE(ended_at,ended_by) ON membership TO $app;"
    $check="has_column_privilege('$app','app_user','email','UPDATE') AND has_column_privilege('$app','membership','ended_at','UPDATE') AND NOT has_column_privilege('$app','membership','role','UPDATE') AND NOT has_column_privilege('$app','app_user','password_hash','UPDATE') AND NOT has_table_privilege('$app','app_user','DELETE,TRUNCATE')"
}
$sql="BEGIN; DO "+'$$'+" BEGIN IF current_database()<>'$db' OR current_user<>'$owner' OR inet_server_addr()<>'127.0.0.1' OR inet_server_port()<>5432 OR (SELECT count(*) FROM public._prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL AND migration_name IN ('0001_employee_access','0002_employee_email_outbox'))<>2 THEN RAISE EXCEPTION 'Target mismatch'; END IF; END "+'$$'+"; SET LOCAL search_path=public; $grant SELECT $check AND has_table_privilege('$app','plant','INSERT') AND has_column_privilege('$app','plant','active','UPDATE') AND has_table_privilege('$app','audit_event','SELECT') AND NOT has_table_privilege('$app','audit_event','UPDATE,DELETE,TRUNCATE') AND NOT has_table_privilege('$app','plant','DELETE,TRUNCATE'); COMMIT;"
Write-Host "Local $owner password"
$result=@(& 'C:\Program Files\PostgreSQL\17\bin\psql.exe' -X -W -h 127.0.0.1 -p 5432 -U $owner -d $db -v ON_ERROR_STOP=1 -qAt -c $sql)
$code=$LASTEXITCODE
if($code -ne 0 -or $result.Count -ne 1 -or $result[0] -cne 't'){throw 'Review grants before continuing'}
Write-Host "PASS $db administration grants"
