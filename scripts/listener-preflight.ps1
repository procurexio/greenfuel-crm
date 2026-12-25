#Requires -Version 5.1
# Read-only checks shared by the listener procedure and its regression tests.
function Get-ListenerChecks {
    param([ValidateSet('*','localhost')][string]$ExpectedListener = '*')
    [ordered]@{
        DataDirectory = "lower(replace(current_setting('data_directory'),chr(92),'/')) = 'c:/program files/postgresql/17/data'"
        Listener = "current_setting('listen_addresses') = '$ExpectedListener'"
        PasswordEncryption = "current_setting('password_encryption') = 'scram-sha-256'"
        NoOtherClients = "NOT EXISTS (SELECT FROM pg_stat_activity WHERE backend_type='client backend' AND pid<>pg_backend_pid())"
        NoAdditionalDatabases = "NOT EXISTS (SELECT FROM pg_database WHERE NOT datistemplate AND datname<>'postgres')"
        ConfigurationValid = "NOT EXISTS (SELECT FROM pg_file_settings WHERE error IS NOT NULL)"
        HbaScramOnly = "NOT EXISTS (SELECT FROM pg_hba_file_rules WHERE error IS NOT NULL OR auth_method IS DISTINCT FROM 'scram-sha-256')"
    }
}

function Invoke-ListenerQuery {
    param([string]$Executable, [string[]]$ClientArgs, [string]$Sql, [switch]$Original)
    # PS 5.1 can represent redirected stderr as ErrorRecord and stop before
    # LASTEXITCODE is read. Keep this preference local, and never echo the stream.
    $ErrorActionPreference = 'Continue'
    # Windows PowerShell writes the native exit code to global scope.
    $global:LASTEXITCODE = $null
    if ($Original) {
        $lines = @(& $Executable @ClientArgs -At -c $Sql 2>&1)
        $code = $global:LASTEXITCODE
    } else {
        $lines = @(& $Executable @ClientArgs -qAt -c $Sql 2>&1)
        $code = $global:LASTEXITCODE
    }
    if ($null -eq $code) { throw 'psql could not be started.' }
    if ($code -ne 0) {
        $diagnostic = $lines -join "`n"
        if ($diagnostic -match '28P01|28000|authentication failed|no password supplied|no pg_hba.conf entry') {
            throw "PostgreSQL authentication or HBA rejection (psql exit $code)."
        }
        if ($code -eq 2) { throw 'PostgreSQL connection failed or was lost (psql exit 2). Check service and authentication.' }
        if ($code -eq 3 -or $diagnostic -match 'ERROR:|SQLSTATE') {
            throw "PostgreSQL SQL execution error (psql exit $code). Check permissions and query compatibility."
        }
        throw "psql client failure (exit $code)."
    }
    if ($lines.Count -ne 1 -or $lines[0] -isnot [string]) {
        $stdoutCount = @($lines | Where-Object { $_ -is [string] }).Count
        $otherCount = $lines.Count - $stdoutCount
        throw "Unexpected psql output (exit 0, stdout rows $stdoutCount, diagnostic records $otherCount). Expected one stdout row and no diagnostics."
    }
    return $lines[0]
}

function Assert-ListenerChecks {
    param([string]$Row, [string[]]$Names)
    $values = $Row.Split('|')
    if ($values.Count -ne $Names.Count -or @($values | Where-Object { $_ -cnotin 't','f' }).Count) {
        throw 'Unexpected psql output (exit 0). Expected exactly seven lowercase t/f fields.'
    }
    $failed = @()
    for ($i = 0; $i -lt $Names.Count; $i++) {
        if ($values[$i] -ceq 't') { Write-Host "PASS $($Names[$i])" }
        else {
            Write-Host "FAIL $($Names[$i])"
            $failed += $Names[$i]
        }
    }
    if ($failed.Count) {
        if ($failed -contains 'NoOtherClients') {
            Write-Host 'Exit your own psql sessions with \q. Disconnect your own pgAdmin or IDE sessions normally. Do not terminate other clients.'
        }
        throw "SQL safety checks failed (psql exit 0): $($failed -join ', ')."
    }
}

function Invoke-ListenerChecks {
    param([string]$Executable, [string[]]$ClientArgs, [switch]$AfterRestart, [switch]$CompareOriginal)
    $checks = if ($AfterRestart) { Get-ListenerChecks -ExpectedListener localhost } else { Get-ListenerChecks }
    $sql = 'SELECT ' + ($checks.Values -join ', ') + ';'
    $row = Invoke-ListenerQuery -Executable $Executable -ClientArgs $ClientArgs -Sql $sql
    Assert-ListenerChecks -Row $row -Names @($checks.Keys)
    if ($CompareOriginal) {
        Write-Host 'Read-only comparison: re-enter the local password for the original multiline query.'
        $originalSql = 'SELECT ' + ($checks.Values -join "`r`n AND ") + ';'
        $result = Invoke-ListenerQuery -Executable $Executable -ClientArgs $ClientArgs -Sql $originalSql -Original
        if ($result -ceq 'f') { throw 'Original query returned false. Recheck for workload changes between calls.' }
        if ($result -cne 't') { throw 'Unexpected psql output from the original query.' }
        Write-Host 'PASS OriginalQuery (one lowercase t, exit 0)'
    }
}

function Assert-ListenerSockets {
    param([object[]]$Connections, [int]$MasterId, [switch]$AfterRestart)
    $listeners = @($Connections | Where-Object State -eq 'Listen')
    if (!$listeners.Count -or $MasterId -le 0 -or @($listeners | Where-Object { $_.OwningProcess -ne $MasterId }).Count) {
        throw 'Missing listener or unexpected port owner.'
    }
    if (@($Connections | Where-Object State -eq 'Established').Count) {
        throw 'Established connections detected. Close your own clients normally and retry.'
    }
    if ($AfterRestart -and @($listeners | Where-Object { $_.LocalAddress -notin '127.0.0.1','::1' }).Count) {
        throw 'Unexpected non-loopback listener.'
    }
    Write-Host 'PASS ListenerOwnershipAndWorkload'
}
