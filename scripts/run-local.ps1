<#
.SYNOPSIS
  One-command local launcher for Fashion Souk: MySQL (3307) + Laravel API (8000) + Next.js web (3000).

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\run-local.ps1

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\run-local.ps1 -WebMode dev
#>
param(
    [string]$MysqlBin = 'C:\Program Files\MySQL\MySQL Server 8.0\bin',
    [string]$Php = 'C:\xampp\php\php.exe',
    [ValidateSet('start', 'dev')]
    [string]$WebMode = 'start'
)

$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot

& (Join-Path $here 'start-mysql.ps1') -MysqlBin $MysqlBin
& (Join-Path $here 'start-backend.ps1') -Php $Php
& (Join-Path $here 'start-web.ps1') -Mode $WebMode

Write-Host ''
Write-Host 'Fashion Souk is up:'
Write-Host '  Web storefront : http://localhost:3000'
Write-Host '  REST API       : http://127.0.0.1:8000/api'
Write-Host '  Agency panel   : http://localhost:3000/agency   (agency1@fashionsouk.sy / Agency@1234)'
Write-Host '  Admin panel    : http://localhost:3000/admin    (admin@fashionsouk.sy  / Admin@1234)'
Write-Host '  Mobile API URL : http://10.0.2.2:8000/api (Android emulator default)'
