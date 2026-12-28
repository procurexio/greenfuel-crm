#Requires -Version 5.1
# Run from a verified release in a private, isolated process after authorization.
param([Parameter(Mandatory)][ValidateSet('status','deploy','bootstrap','admin-email','admin-password','add-developer','developer-password','remove-developer')]$Operation,
 [Parameter(Mandatory)][ValidatePattern('^[a-f0-9]{40}$')][string]$Commit,
 [Parameter(Mandatory)][string]$DbHost,[Parameter(Mandatory)][string]$Psql)
$ErrorActionPreference='Stop'
Set-Location (Join-Path $PSScriptRoot '..\..')
if($DbHost -cnotmatch '^[a-z][a-z0-9.-]+\.[a-z0-9-]+$' -or $env:CRM_DATABASE_HOST -cne $DbHost -or $env:CRM_ENV -cne 'production' -or $env:NODE_ENV -cne 'production' -or $env:PGOPTIONS -or $env:PGSERVICE -or $env:PGPASSWORD -or $env:DATABASE_URL -or $env:TEST_DATABASE_URL -or $env:PRODUCTION_DATABASE_URL -or $env:LOCAL_MIGRATION_URL -or $env:PRODUCTION_MIGRATION_URL -or $env:CRM_APPROVAL -or !(Test-Path -LiteralPath $env:NODE_EXTRA_CA_CERTS -PathType Leaf)){throw 'Check isolated production environment'}
$head=git rev-parse HEAD
if($LASTEXITCODE -or $head -cne $Commit){throw 'Release mismatch'}
$dirty=git status --porcelain
if($LASTEXITCODE -or $dirty -or (Get-ChildItem -Force -Filter '.env*' | Where-Object Name -NotMatch '\.example$')){throw 'Require clean release without dotenv files'}
$files=@(Get-ChildItem prisma/migrations -Directory | Sort-Object Name)
if($files.Count -ne 24 -or $files[-1].Name -cne '0024_account_security'){throw 'Unapproved history'}
$role='greenfuel_prod_migrator'
$target="$Operation@$DbHost/greenfuel_prod/0024_account_security"
if((Read-Host "After authorization and recovery review type $target") -cne $target){throw 'Cancelled'}
try{
 $env:PGSSLMODE='verify-full'
 $env:PGSSLROOTCERT=$env:NODE_EXTRA_CA_CERTS
 $env:PGPASSWORD=[Net.NetworkCredential]::new('',(Read-Host 'Migrator password' -AsSecureString)).Password
 if(!$env:PGPASSWORD){throw 'Missing secret'}
 $query="SELECT current_user=session_user AND session_user='greenfuel_prod_migrator' AND current_database()='greenfuel_prod' AND pg_get_userbyid(datdba)='greenfuel_prod_owner' AND inet_server_addr()='127.0.0.1' AND inet_server_port()=5432 AND has_schema_privilege('public','CREATE') AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole AND EXISTS(SELECT FROM pg_stat_ssl WHERE pid=pg_backend_pid() AND ssl) FROM pg_database JOIN pg_roles ON rolname=current_user WHERE datname=current_database()"
 if($Operation -eq 'deploy'){
  $query="SELECT ($query) AND NOT EXISTS(SELECT FROM pg_class WHERE relnamespace='public'::regnamespace)"
 }
 $rows=@(& $Psql -X -w -qAt -v ON_ERROR_STOP=1 -h $DbHost -p 5432 -U $role -d greenfuel_prod -c $query)
 if($LASTEXITCODE -or $rows.Count -ne 1 -or $rows[0] -cne 't'){throw 'Target check failed or initial deployment already attempted'}
 $env:PRODUCTION_MIGRATION_URL="postgresql://$role"+':'+[Uri]::EscapeDataString($env:PGPASSWORD)+"@$DbHost"+':5432/greenfuel_prod'
 $env:PGPASSWORD=$null
 $env:CRM_APPROVAL=$target
 if($Operation -notin 'status','deploy'){& node.exe --conditions=react-server scripts/production-accounts.mts $Operation}
 else{& .\node_modules\.bin\prisma.cmd migrate $Operation --config prisma.production.config.ts}
 if($LASTEXITCODE){throw 'Stop and review status, never retry blindly'}
}finally{
 $env:PGPASSWORD=$null
 $env:PRODUCTION_MIGRATION_URL=$null
 $env:CRM_APPROVAL=$null
 $env:PGSSLMODE=$null
 $env:PGSSLROOTCERT=$null
}
