param(
    [Parameter(Mandatory = $true)][string]$PasswordFile,
    [string]$PostgresBin = 'C:\Program Files\PostgreSQL\18\bin',
    [int]$Port = 5433
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$dataDirectory = Join-Path $projectRoot 'backend/.postgres-data'
$envFile = Join-Path $projectRoot 'backend/.env'
$initdb = Join-Path $PostgresBin 'initdb.exe'
$pgctl = Join-Path $PostgresBin 'pg_ctl.exe'
$psql = Join-Path $PostgresBin 'psql.exe'
$createdb = Join-Path $PostgresBin 'createdb.exe'
foreach ($executable in @($initdb, $pgctl, $psql, $createdb)) {
    if (!(Test-Path -LiteralPath $executable)) { throw "PostgreSQL executable not found: $executable" }
}
$databasePassword = (Get-Content -LiteralPath $PasswordFile -Raw).Trim()
if ([string]::IsNullOrWhiteSpace($databasePassword)) { throw 'The password file is empty.' }

$previousPassword = $env:PGPASSWORD
$previousTimeout = $env:PGCONNECT_TIMEOUT
try {
    if (!(Test-Path -LiteralPath (Join-Path $dataDirectory 'PG_VERSION'))) {
        if (Test-Path -LiteralPath $dataDirectory) { throw 'The data directory exists but is not initialized.' }
        & $initdb -D $dataDirectory -U postgres --auth=scram-sha-256 "--pwfile=$PasswordFile" --encoding=UTF8
        if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL initialization failed.' }
    }
    & $pgctl -D $dataDirectory status *> $null
    if ($LASTEXITCODE -ne 0) {
        & $pgctl -D $dataDirectory -l (Join-Path $dataDirectory 'server.log') -o "-h 127.0.0.1 -p $Port" -w start
        if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL could not start. Check server.log and the selected port.' }
    }
    $env:PGPASSWORD = $databasePassword
    $env:PGCONNECT_TIMEOUT = '5'
    $exists = & $psql -w -h 127.0.0.1 -p $Port -U postgres -d postgres -At -c "SELECT 1 FROM pg_database WHERE datname = 'DevSphere';"
    if ($LASTEXITCODE -ne 0) { throw 'Could not connect to the local PostgreSQL instance.' }
    if (($exists | Out-String).Trim() -ne '1') {
        & $createdb -w -h 127.0.0.1 -p $Port -U postgres --maintenance-db=postgres DevSphere
        if ($LASTEXITCODE -ne 0) { throw 'Could not create DevSphere.' }
    }
    if (!(Test-Path -LiteralPath $envFile)) {
        Copy-Item -LiteralPath (Join-Path $projectRoot 'backend/.env.example') -Destination $envFile
    }
    $databaseUrl = 'postgresql+psycopg://postgres:{0}@127.0.0.1:{1}/DevSphere' -f [Uri]::EscapeDataString($databasePassword), $Port
    $content = [IO.File]::ReadAllText($envFile)
    if ($content -match '(?m)^DATABASE_URL=.*$') {
        $content = [regex]::Replace($content, '(?m)^DATABASE_URL=.*$', [System.Text.RegularExpressions.MatchEvaluator]{ param($match) "DATABASE_URL=$databaseUrl" })
    } else {
        $content += "`r`nDATABASE_URL=$databaseUrl`r`n"
    }
    [IO.File]::WriteAllText($envFile, $content, [Text.UTF8Encoding]::new($false))
    Write-Output "DevSphere is available on 127.0.0.1:$Port. Backend configuration updated."
} finally {
    $env:PGPASSWORD = $previousPassword
    $env:PGCONNECT_TIMEOUT = $previousTimeout
    $databasePassword = $null
    $databaseUrl = $null
}
