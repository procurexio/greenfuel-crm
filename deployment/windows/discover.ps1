#Requires -Version 5.1
# Read only. Review locally, redact paths and account identities before sharing.
param([string]$NginxConfig,[string]$WacsExe,[string]$BackupPath)
Get-CimInstance Win32_OperatingSystem | Select-Object Caption,Version,BuildNumber,OSArchitecture,FreePhysicalMemory | Format-List
Get-CimInstance Win32_ComputerSystem | Select-Object NumberOfLogicalProcessors,TotalPhysicalMemory | Format-List
Get-CimInstance Win32_Processor | Select-Object LoadPercentage
Get-Volume | Format-Table DriveLetter,HealthStatus,Size,SizeRemaining
if($BackupPath){Get-Item -LiteralPath $BackupPath | Select-Object PSDrive,Attributes}
Get-Command node.exe,npm.cmd,psql.exe,nginx.exe,wacs.exe,pm2.cmd,nssm.exe -All -ErrorAction SilentlyContinue | Format-Table Name,Source,Version
Get-ItemProperty 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' | Where-Object DisplayName -Match '^Node\.js' | Select-Object DisplayName,DisplayVersion,InstallLocation
if(Get-Command node.exe -ErrorAction SilentlyContinue){node.exe --version}
if(Get-Command npm.cmd -ErrorAction SilentlyContinue){npm.cmd --version}
if($WacsExe){(Get-Item -LiteralPath $WacsExe).VersionInfo | Select-Object FileVersion,ProductVersion}
Get-CimInstance Win32_Service | Where-Object { $_.Name -match 'postgres|mysql|nginx|node|win-acme' -or $_.PathName -match 'winsw|nssm|node\.exe|pm2' } | Format-Table Name,State,StartMode,StartName,ProcessId
Get-Process | Sort-Object WorkingSet64 -Descending | Format-Table Id,ProcessName,CPU,WorkingSet64
Get-Process nginx,node,postgres,mysqld -ErrorAction SilentlyContinue | Select-Object Path,ProductVersion -Unique | Format-List
if($NginxConfig){
 Select-String -LiteralPath $NginxConfig -Pattern '^\s*include\s+[^;]+;' | ForEach-Object {$_.Matches[0].Value}
}
Get-ScheduledTask | Where-Object { $_.TaskName -match 'acme|renew|nginx|node|backup' -or $_.Actions.Execute -match 'node|wacs|nginx|pm2' } | ForEach-Object {
 $info=$_ | Get-ScheduledTaskInfo
 [pscustomobject]@{Task=$_.TaskName;RunAs=$_.Principal.UserId;Executable=$_.Actions.Execute -join ',';State=$_.State;Next=$info.NextRunTime;Result=$info.LastTaskResult}
} | Format-List
Get-NetFirewallProfile | Format-Table Name,Enabled,DefaultInboundAction,DefaultOutboundAction
Get-NetFirewallRule -PolicyStore ActiveStore -Enabled True | Group-Object Direction,Action | Select-Object Name,Count
Get-NetTCPConnection -State Listen | Sort-Object LocalPort | Format-Table LocalAddress,LocalPort,OwningProcess
netstat.exe -ano -p tcp | Select-String LISTENING
Get-NetUDPEndpoint | Format-Table LocalAddress,LocalPort,OwningProcess
