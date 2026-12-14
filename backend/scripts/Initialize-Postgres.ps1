[CmdletBinding()]
param(
    [string]$EnvFile = (Join-Path $PSScriptRoot '../.env'),
    [string]$PostgresBin,
    [string]$BackupDirectory = (Join-Path $PSScriptRoot '../../.local/backups')
)

$ErrorActionPreference = 'Stop'
$settings = @{}
if (Test-Path -LiteralPath $EnvFile) {
    foreach ($line in Get-Content -LiteralPath $EnvFile) {
        if ($line -match '^\s*([^#=]+)=(.*)$') {
            $settings[$Matches[1].Trim()] = $Matches[2].Trim().Trim('"').Trim("'")
        }
    }
}
foreach ($settingName in @('DB_URL', 'DB_USERNAME', 'DB_PASSWORD')) {
    $environmentValue = [Environment]::GetEnvironmentVariable($settingName)
    if ($null -ne $environmentValue) { $settings[$settingName] = $environmentValue }
}
if (!$settings['DB_URL'] -or !$settings['DB_USERNAME']) {
    throw 'Set DB_URL and DB_USERNAME in backend/.env or environment variables.'
}
if ($settings['DB_URL'] -notmatch '^jdbc:postgresql://([^/:?#]+)(?::(\d+))?/([^/?#]+)$') {
    throw 'DB_URL must use jdbc:postgresql://host:port/database (without query parameters).'
}
$databaseHost = $Matches[1]
$databasePort = if ($Matches[2]) { $Matches[2] } else { '5432' }
$databaseName = $Matches[3]

if (!$PostgresBin) {
    $psqlCommand = Get-Command psql -ErrorAction SilentlyContinue
    if ($psqlCommand) { $PostgresBin = Split-Path $psqlCommand.Source }
    elseif ($env:ProgramFiles) {
        $installation = Get-ChildItem (Join-Path $env:ProgramFiles 'PostgreSQL') -Directory -ErrorAction SilentlyContinue |
            Where-Object { Test-Path (Join-Path $_.FullName 'bin/psql.exe') } |
            Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1
        if ($installation) { $PostgresBin = Join-Path $installation.FullName 'bin' }
    }
}
if (!$PostgresBin) { throw 'PostgreSQL client tools not found. Pass -PostgresBin with their directory.' }
$psql = Join-Path $PostgresBin $(if ($IsWindows -or $env:OS -eq 'Windows_NT') { 'psql.exe' } else { 'psql' })
$pgDump = Join-Path $PostgresBin $(if ($IsWindows -or $env:OS -eq 'Windows_NT') { 'pg_dump.exe' } else { 'pg_dump' })
$pgRestore = Join-Path $PostgresBin $(if ($IsWindows -or $env:OS -eq 'Windows_NT') { 'pg_restore.exe' } else { 'pg_restore' })
foreach ($client in @($psql, $pgDump, $pgRestore)) {
    if (!(Test-Path -LiteralPath $client)) { throw "PostgreSQL client not found: $client" }
}

$previousPassword = $env:PGPASSWORD
$previousOptions = $env:PGOPTIONS
$previousEncoding = $env:PGCLIENTENCODING
try {
    $env:PGPASSWORD = $settings['DB_PASSWORD']
    $env:PGOPTIONS = '-c search_path=public -c lock_timeout=10s -c statement_timeout=120s'
    $env:PGCLIENTENCODING = 'UTF8'
    $connectionArguments = @('-h', $databaseHost, '-p', $databasePort, '-U', $settings['DB_USERNAME'], '-d', $databaseName, '-w')
    New-Item -ItemType Directory -Path $BackupDirectory -Force | Out-Null
    $backupPath = Join-Path $BackupDirectory ("postgres-before-setup-{0}-{1}.dump" -f (Get-Date -Format 'yyyyMMdd-HHmmss'), ([guid]::NewGuid().ToString('N').Substring(0, 8)))
    & $pgDump @connectionArguments --format=custom --file=$backupPath
    if ($LASTEXITCODE -ne 0) { throw 'Backup failed. No schema or data changes were applied.' }
    & $pgRestore --list $backupPath | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Backup archive validation failed. No schema or data changes were applied.' }
    Write-Host "Backup: $([IO.Path]::GetFullPath($backupPath))"

    & $psql @connectionArguments -X --set=ON_ERROR_STOP=1 --single-transaction `
        --file (Join-Path $PSScriptRoot 'postgresql/schema.sql') `
        --file (Join-Path $PSScriptRoot 'postgresql/seed.sql') `
        --file (Join-Path $PSScriptRoot 'postgresql/payments.sql') `
        --file (Join-Path $PSScriptRoot 'postgresql/discounts.sql')
    if ($LASTEXITCODE -ne 0) { throw 'Setup failed and its transaction was rolled back. The backup is retained.' }
    Write-Host 'PostgreSQL schema ready. Existing records were preserved.'
} finally {
    $env:PGPASSWORD = $previousPassword
    $env:PGOPTIONS = $previousOptions
    $env:PGCLIENTENCODING = $previousEncoding
}
