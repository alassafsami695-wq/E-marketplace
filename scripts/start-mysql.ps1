<#
.SYNOPSIS
  Starts the local MySQL server used by Fashion Souk (default port 3307).

.DESCRIPTION
  - If something is already listening on the port, the script exits successfully.
  - If no data directory exists, it initializes one (insecure root, local dev only).
  - Creates the database if it does not exist yet.
  - Logs are written next to the data directory (out.log / err.log).

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\start-mysql.ps1

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\start-mysql.ps1 -MysqlBin "C:\Program Files\MySQL\MySQL Server 8.0\bin"
#>
param(
    [string]$MysqlBin = 'C:\Program Files\MySQL\MySQL Server 8.0\bin',
    [string]$DataRoot = (Join-Path $env:LOCALAPPDATA 'Temp\opencode\fashion_souk_mysql'),
    [int]$Port = 3307,
    [string]$Database = 'fashion_souk'
)

$ErrorActionPreference = 'Stop'

function Test-LocalPort {
    param([int]$Port)
    $client = $null
    try {
        $client = New-Object System.Net.Sockets.TcpClient
        $iar = $client.BeginConnect('127.0.0.1', $Port, $null, $null)
        $ok = $iar.AsyncWaitHandle.WaitOne(300, $false)
        if ($ok -and $client.Connected) {
            $client.EndConnect($iar)
            return $true
        }
    } catch {
        return $false
    } finally {
        if ($client -ne $null) { $client.Close() }
    }
    return $false
}

$mysqld = Join-Path $MysqlBin 'mysqld.exe'
$mysql = Join-Path $MysqlBin 'mysql.exe'

if (Test-LocalPort -Port $Port) {
    Write-Host "[mysql] Already listening on 127.0.0.1:$Port"
} else {
    if (-not (Test-Path $mysqld)) {
        throw "mysqld.exe was not found at '$mysqld'. Pass -MysqlBin <path to the MySQL bin folder>."
    }

    New-Item -ItemType Directory -Force -Path $DataRoot | Out-Null
    $dataDir = Join-Path $DataRoot 'data'
    $ini = Join-Path $DataRoot 'my.ini'

    if (-not (Test-Path $ini)) {
        @(
            '[mysqld]',
            "port=$Port",
            'bind-address=127.0.0.1',
            'character-set-server=utf8mb4',
            'collation-server=utf8mb4_unicode_ci',
            'mysqlx=0',
            'skip-log-bin'
        ) | Set-Content -Path $ini -Encoding Ascii
    }

    $hasData = (Test-Path $dataDir) -and ((Get-ChildItem -Force $dataDir -ErrorAction SilentlyContinue | Measure-Object).Count -gt 0)
    if (-not $hasData) {
        New-Item -ItemType Directory -Force -Path $dataDir | Out-Null
        Write-Host '[mysql] Initializing a new data directory (root without password, local development only)...'
        $initOut = Join-Path $DataRoot 'init.log'
        $initErr = Join-Path $DataRoot 'init.err.log'
        $init = Start-Process -FilePath $mysqld -ArgumentList @("--defaults-file=`"$ini`"", "--datadir=`"$dataDir`"", '--initialize-insecure') -WindowStyle Hidden -Wait -PassThru -RedirectStandardOutput $initOut -RedirectStandardError $initErr
        if ($init.ExitCode -ne 0) {
            throw "MySQL initialization failed (exit code $($init.ExitCode)). See $initErr"
        }
    }

    Write-Host "[mysql] Starting mysqld on 127.0.0.1:$Port ..."
    $outLog = Join-Path $DataRoot 'out.log'
    $errLog = Join-Path $DataRoot 'err.log'
    Start-Process -FilePath $mysqld -ArgumentList @("--defaults-file=`"$ini`"", "--datadir=`"$dataDir`"") -WindowStyle Hidden -RedirectStandardOutput $outLog -RedirectStandardError $errLog | Out-Null

    $ready = $false
    for ($i = 0; $i -lt 80; $i++) {
        Start-Sleep -Milliseconds 500
        if (Test-LocalPort -Port $Port) { $ready = $true; break }
    }
    if (-not $ready) {
        throw "MySQL did not start on port $Port within 40 seconds. See $errLog"
    }
    Write-Host "[mysql] Ready on 127.0.0.1:$Port"
}

if (Test-Path $mysql) {
    & $mysql -h 127.0.0.1 -P $Port -u root -e "CREATE DATABASE IF NOT EXISTS ``$Database`` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;" 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "[mysql] Database '$Database' is available."
    } else {
        Write-Warning "[mysql] Could not verify/create database '$Database'. Run the command manually if needed."
    }
}
