#Requires -Version 5.1
param([Parameter(Mandatory)][guid]$Assignment)
$ErrorActionPreference='Stop'
Set-Location (Join-Path $PSScriptRoot '..')
if($env:TEST_DATABASE_URL -or $env:PRODUCTION_DATABASE_URL -or $env:LOCAL_MIGRATION_URL -or $env:NODE_ENV -eq 'production'){throw 'Use a fresh local terminal'}
try {
 $secret=Read-Host 'Password for greenfuel_test_app' -AsSecureString
 $env:TEST_DATABASE_URL='postgresql://greenfuel_test_app:'+ [Uri]::EscapeDataString([Net.NetworkCredential]::new('', $secret).Password)+'@127.0.0.1:5432/greenfuel_test'
 $env:EMAIL_NOTIFICATIONS_ENABLED='true'
 $env:EMAIL_TEST_RECIPIENT=Read-Host 'Single approved recipient'
 & node.exe --conditions=react-server --env-file=.env.local scripts/email.mts acceptance $Assignment
 if($LASTEXITCODE){throw 'Stop and review. Do not repeat.'}
}finally{
 $env:EMAIL_NOTIFICATIONS_ENABLED=$null
 $env:EMAIL_TEST_RECIPIENT=$null
 $env:TEST_DATABASE_URL=$null
}