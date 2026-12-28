#Requires -Version 5.1
# Dedicated renewal hook. Bind expected host and prefix in protected task config.
param([Parameter(Mandatory)][string]$Computer,[Parameter(Mandatory)][string]$Prefix,
 [Parameter(Mandatory)][string]$Config,[Parameter(Mandatory)][string]$RenewalId)
$ErrorActionPreference='Stop'
if($Computer -ine $env:COMPUTERNAME -or !$env:CRM_RENEWAL_ID -or $RenewalId -cne $env:CRM_RENEWAL_ID -or $env:CRM_RELOAD_APPROVAL -cne "$Computer|$Prefix|$Config|$RenewalId"){throw 'Reload not approved'}
$exe=Join-Path $Prefix nginx.exe
& $exe -p $Prefix -c $Config -t
if($LASTEXITCODE){throw 'Invalid configuration. Do not reload.'}
& $exe -p $Prefix -c $Config -s reload
if($LASTEXITCODE){throw 'Reload failed. Check the existing master.'}
