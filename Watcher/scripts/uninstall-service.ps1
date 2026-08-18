#Requires -RunAsAdministrator

<#
.SYNOPSIS
    Uninstalls the Sidian Activity Agent Windows Service.

.DESCRIPTION
    This script removes the Sidian Activity Agent service and optionally deletes log files.

.PARAMETER ServiceName
    Name of the Windows Service to remove. Defaults to SidianActivityAgent

.PARAMETER RemoveLogs
    If specified, also removes all log files from ProgramData

.EXAMPLE
    .\uninstall-service.ps1

.EXAMPLE
    .\uninstall-service.ps1 -RemoveLogs
#>

param(
    [Parameter(Mandatory=$false)]
    [string]$ServiceName = "SidianActivityAgent",
    
    [Parameter(Mandatory=$false)]
    [switch]$RemoveLogs
)

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "  Sidian Activity Agent Uninstaller " -ForegroundColor Cyan
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host ""

# Verify running as Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Error "This script must be run as Administrator"
    exit 1
}

# Check if service exists
Write-Host "[1/3] Checking for service..." -ForegroundColor Cyan
$service = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue

if (-not $service) {
    Write-Warning "Service '$ServiceName' not found"
    Write-Host "      Nothing to uninstall" -ForegroundColor Gray
    Write-Host ""
    exit 0
}

Write-Host "      Service found: $ServiceName" -ForegroundColor Gray
Write-Host ""

# Stop service if running
Write-Host "[2/3] Stopping service..." -ForegroundColor Cyan
if ($service.Status -eq 'Running') {
    try {
        Stop-Service -Name $ServiceName -Force -ErrorAction Stop
        Write-Host "      Service stopped" -ForegroundColor Gray
        Start-Sleep -Seconds 2
    }
    catch {
        Write-Warning "Failed to stop service: $_"
        Write-Host "      Continuing with removal..." -ForegroundColor Yellow
    }
} else {
    Write-Host "      Service already stopped" -ForegroundColor Gray
}
Write-Host ""

# Delete service
Write-Host "[3/3] Removing service..." -ForegroundColor Cyan
$deleteResult = sc.exe delete $ServiceName 2>&1

if ($LASTEXITCODE -eq 0) {
    Write-Host "      Service removed successfully ✓" -ForegroundColor Green
    Write-Host ""
} else {
    Write-Error "Failed to remove service: $deleteResult"
    exit 1
}

# Handle log files
$logDir = "$env:ProgramData\SidianAgent"

if ($RemoveLogs) {
    if (Test-Path $logDir) {
        Write-Host "Removing log files..." -ForegroundColor Yellow
        
        try {
            Remove-Item -Recurse -Force $logDir -ErrorAction Stop
            Write-Host "✓ Log files removed" -ForegroundColor Green
        }
        catch {
            Write-Warning "Failed to remove log directory: $_"
            Write-Host "  You may need to manually delete: $logDir" -ForegroundColor Gray
        }
    } else {
        Write-Host "No log files found" -ForegroundColor Gray
    }
} else {
    if (Test-Path $logDir) {
        $logFiles = Get-ChildItem -Path "$logDir\logs" -Filter "*.jsonl" -ErrorAction SilentlyContinue
        $logCount = ($logFiles | Measure-Object).Count
        $logSize = ($logFiles | Measure-Object -Property Length -Sum).Sum
        $logSizeMB = [math]::Round($logSize / 1MB, 2)
        
        Write-Host ""
        Write-Host "Log Files Preserved:" -ForegroundColor Cyan
        Write-Host "  Location: $logDir\logs" -ForegroundColor Gray
        Write-Host "  Files:    $logCount" -ForegroundColor Gray
        Write-Host "  Size:     $logSizeMB MB" -ForegroundColor Gray
        Write-Host ""
        Write-Host "To remove logs, run:" -ForegroundColor Yellow
        Write-Host "  Remove-Item -Recurse -Force '$logDir'" -ForegroundColor DarkGray
    }
}

Write-Host ""
Write-Host "=====================================" -ForegroundColor Green
Write-Host "  Uninstallation Complete           " -ForegroundColor Green
Write-Host "=====================================" -ForegroundColor Green
Write-Host ""



