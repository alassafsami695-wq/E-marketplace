<#
.SYNOPSIS
  Starts the Fashion Souk Laravel REST API (php artisan serve) in the background.

.DESCRIPTION
  - Does nothing if the port is already listening.
  - Logs are written to %TEMP%\fashion_souk_api_out.log and %TEMP%\fashion_souk_api_err.log.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\start-backend.ps1

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\start-backend.ps1 -Php "C:\xampp\php\php.exe" -Port 8000
#>
param(
    [string]$Php = 'C:\xampp\php\php.exe',
    [int]$Port = 8000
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
    Write-Host "[api] Already listening on 127.0.0.1:$Port"
    exit 0
}

if (-not (Test-Path $Php)) {
    $cmd = Get-Command php -ErrorAction SilentlyContinue
    if ($cmd) {
        $Php = $cmd.Source
    } else {
        throw "PHP was not found at '$Php' and is not in PATH. Pass -Php <path to php.exe>."
    }
}

$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root 'backend'
if (-not (Test-Path (Join-Path $backend 'artisan'))) {
    throw "Laravel project was not found at '$backend'."
}

# php artisan serve's built-in server bypasses server.php for existing static files.
# If public/storage is a real junction/symlink, /storage/* images are served without
# CORS headers and Flutter Web (localhost:*) cannot load them. Remove the junction so
# backend/server.php can serve storage files from storage/app/public with CORS.
$publicStorage = Join-Path $backend 'public\storage'
if (Test-Path $publicStorage) {
    $item = Get-Item $publicStorage -Force
    if ($item.LinkType) {
        Write-Host "[api] Removing public/storage $($item.LinkType) so server.php can serve /storage with CORS..."
        cmd /c rmdir "$($item.FullName)" | Out-Null
    }
}

Write-Host "[api] Starting Laravel API on http://127.0.0.1:$Port ..."
$out = Join-Path $env:TEMP 'fashion_souk_api_out.log'
$err = Join-Path $env:TEMP 'fashion_souk_api_err.log'
Start-Process -FilePath $Php -ArgumentList @('artisan', 'serve', '--host=127.0.0.1', "--port=$Port") -WorkingDirectory $backend -WindowStyle Hidden -RedirectStandardOutput $out -RedirectStandardError $err | Out-Null

$ready = $false
for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Milliseconds 500
    if (Test-LocalPort -Port $Port) { $ready = $true; break }
}
if (-not $ready) {
    throw "The API did not start on port $Port within 30 seconds. See $err"
}

try {
    $resp = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/api/settings/public" -UseBasicParsing -TimeoutSec 10
    Write-Host "[api] Ready: http://127.0.0.1:$Port/api (HTTP $($resp.StatusCode))"
} catch {
    Write-Warning "[api] Port $Port is open but the health request failed: $($_.Exception.Message)"
}
