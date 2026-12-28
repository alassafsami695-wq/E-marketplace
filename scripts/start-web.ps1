<#
.SYNOPSIS
  Starts the Fashion Souk Next.js web app (production server by default, or the dev server).

.DESCRIPTION
  - Mode 'start' serves the existing production build in web\.next (run "npm run build" in web\ first).
  - Mode 'dev' runs "npm run dev" (hot reload).
  - Does nothing if the port is already listening.
  - Logs are written to %TEMP%\fashion_souk_web_out.log and %TEMP%\fashion_souk_web_err.log.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\start-web.ps1

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\start-web.ps1 -Mode dev
#>
param(
    [ValidateSet('start', 'dev')]
    [string]$Mode = 'start',
    [int]$Port = 3000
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

if (Test-LocalPort -Port $Port) {
    Write-Host "[web] Already listening on 127.0.0.1:$Port"
    exit 0
}

$root = Split-Path -Parent $PSScriptRoot
$web = Join-Path $root 'web'
if (-not (Test-Path (Join-Path $web 'package.json'))) {
    throw "Next.js project was not found at '$web'."
}

if ($Mode -eq 'start' -and -not (Test-Path (Join-Path $web '.next\BUILD_ID'))) {
    Write-Host '[web] No production build found (web\.next). Run "npm run build" inside web\ first, or run this script with -Mode dev.'
    exit 1
}

$npmCmd = Get-Command npm.cmd -ErrorAction SilentlyContinue
if (-not $npmCmd) {
    $npmCmd = Get-Command npm -ErrorAction SilentlyContinue
}
if (-not $npmCmd) {
    throw 'npm was not found in PATH. Install Node.js 20+ first.'
}
$npm = $npmCmd.Source

$npmArgs = if ($Mode -eq 'dev') { @('run', 'dev') } else { @('run', 'start') }
Write-Host "[web] Starting Next.js ($Mode) on http://localhost:$Port ..."
$out = Join-Path $env:TEMP 'fashion_souk_web_out.log'
$err = Join-Path $env:TEMP 'fashion_souk_web_err.log'
Start-Process -FilePath $npm -ArgumentList $npmArgs -WorkingDirectory $web -WindowStyle Hidden -RedirectStandardOutput $out -RedirectStandardError $err | Out-Null

$attempts = if ($Mode -eq 'dev') { 180 } else { 80 }
$ready = $false
for ($i = 0; $i -lt $attempts; $i++) {
    Start-Sleep -Milliseconds 500
    if (Test-LocalPort -Port $Port) { $ready = $true; break }
}
if (-not $ready) {
    throw "The web app did not start on port $Port in time. See $err"
}

try {
    $resp = Invoke-WebRequest -Uri "http://localhost:$Port/" -UseBasicParsing -TimeoutSec 20
    Write-Host "[web] Ready: http://localhost:$Port (HTTP $($resp.StatusCode))"
} catch {
    Write-Warning "[web] Port $Port is open but the home page request failed: $($_.Exception.Message)"
}
