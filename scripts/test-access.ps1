#Requires -Version 5.1
param([ValidateSet('Database','Browser','Outbox','Admin','Complaints','Assignments','Visits','Rtp','Returns','Throttle','Portal','Sla','Reports','Mail','Decisions','Signin','Cases','Customer','Mobile')][string]$Suite='Database')
$ErrorActionPreference='Stop'
Set-Location (Join-Path $PSScriptRoot '..')
if($env:DATABASE_URL -or $env:PRODUCTION_DATABASE_URL -or $env:CRM_DATABASE_HOST -or $env:LOCAL_MIGRATION_URL -or $env:NODE_ENV -eq 'production'){throw 'Use a fresh local test process'}
function Read-TestUrl([string]$Kind){
    $user="greenfuel_test_$Kind"
    $secret=Read-Host "Password for $user" -AsSecureString
    if(!$secret.Length){throw 'Missing password'}
    $value=[Net.NetworkCredential]::new('', $secret).Password
    return "postgresql://$user"+':'+[uri]::EscapeDataString($value)+'@127.0.0.1:5432/greenfuel_test'
}
try {
    $env:CRM_ENV='test'
    $env:TEST_DATABASE_URL=Read-TestUrl app
    if($Suite -eq 'Database'){
        & npm.cmd run prisma:generate
        if($LASTEXITCODE){throw 'Generation failed'}
        $env:LOCAL_MIGRATION_URL=Read-TestUrl migrator
        $env:CONFIRM_DB_TEST='greenfuel_test'
        & npm.cmd run test:db
    } elseif($Suite -in 'Admin','Complaints','Assignments','Visits','Rtp','Returns','Throttle','Portal','Sla','Reports','Mail','Decisions','Signin','Cases','Customer','Mobile'){
        $env:CONFIRM_ADMIN_TEST="greenfuel_test"
        $env:EMAIL_NOTIFICATIONS_ENABLED="false"
        if($Suite -eq 'Signin'){ & npm.cmd run test:admin -- tests/admin/signin.test.ts tests/admin/account.test.ts tests/admin/passwords.test.ts } elseif($Suite -eq 'Cases'){ & npm.cmd run test:admin -- tests/admin/cases.test.ts } elseif($Suite -eq 'Customer'){ & npm.cmd run test:admin -- tests/admin/customer.test.ts tests/admin/paging.test.ts } elseif($Suite -eq 'Mobile'){ & npm.cmd run test:admin -- tests/admin/mobile.test.ts } elseif($Suite -eq 'Decisions'){ & npm.cmd run test:admin -- tests/admin/decisions.test.ts } elseif($Suite -eq 'Throttle'){ & npm.cmd run test:admin -- tests/admin/throttle.test.ts } elseif($Suite -eq 'Mail'){ & npm.cmd run test:admin -- tests/admin/mail.test.ts tests/admin/assignments.test.ts } elseif($Suite -eq 'Reports'){ & npm.cmd run test:admin -- tests/admin/reports.test.ts } elseif($Suite -eq 'Sla'){ & npm.cmd run test:admin -- tests/admin/sla.test.ts } elseif($Suite -eq 'Portal'){ & npm.cmd run test:admin -- tests/admin/portal.test.ts } elseif($Suite -eq 'Returns'){ & npm.cmd run test:admin -- tests/admin/returns.test.ts } elseif($Suite -eq 'Rtp'){ & npm.cmd run test:admin -- tests/admin/rtp.test.ts } elseif($Suite -eq 'Visits'){ & npm.cmd run test:admin -- tests/admin/visits.test.ts } elseif($Suite -eq 'Assignments'){ & npm.cmd run test:admin -- tests/admin/assignments.test.ts } elseif($Suite -eq 'Complaints'){ & npm.cmd run test:admin -- tests/admin/complaints.test.ts } else { & npm.cmd run test:admin }
    } elseif($Suite -eq "Outbox"){
        $env:CONFIRM_EMAIL_TEST="greenfuel_test"
        & npm.cmd run test:outbox
    } else {
        $env:PLAYWRIGHT_CHANNEL='msedge'
        $env:CONFIRM_BROWSER_TEST='greenfuel_test'
        & npm.cmd run test:smoke
    }
    if($LASTEXITCODE){throw 'Test failed. Preserve fixtures and review.'}
} finally {
    $env:LOCAL_MIGRATION_URL=$null
    $env:CONFIRM_ADMIN_TEST=$null
    $env:CONFIRM_EMAIL_TEST=$null
    $env:CONFIRM_DB_TEST=$null
    $env:TEST_DATABASE_URL=$null
    $env:CONFIRM_BROWSER_TEST=$null
    $env:CRM_ENV=$null
}