#Requires -RunAsAdministrator

<#
.SYNOPSIS
    Installs the Sidian Activity Agent as a Windows Service.

.DESCRIPTION
    This script automates the installation of the Sidian Activity Agent.
    It creates and starts a Windows Service that monitors user activity.

.PARAMETER ExePath
    Path to the SidianAgent.exe executable. Defaults to .\SidianAgent.exe

.PARAMETER ServiceName
    Name of the Windows Service. Defaults to SidianActivityAgent

.EXAMPLE
    .\install-service.ps1

.EXAMPLE
    .\install-service.ps1 -ExePath "C:\MyPath\SidianAgent.exe"
#>

param(
    [Parameter(Mandatory=$false)]
    [string]$ExePath = ".\SidianAgent.exe",
    
    [Parameter(Mandatory=$false)]
    [string]$ServiceName = "SidianActivityAgent"
)

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "  Sidian Activity Agent Installer   " -ForegroundColor Cyan
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host ""

# Verify running as Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Error "This script must be run as Administrator"
    exit 1
}

# Verify executable exists
if (-not (Test-Path $ExePath)) {
    Write-Error "Executable not found at: $ExePath"
    Write-Host ""
    Write-Host "Please ensure SidianAgent.exe is in the current directory, or specify the path:" -ForegroundColor Yellow
    Write-Host "  .\install-service.ps1 -ExePath 'C:\Path\To\SidianAgent.exe'" -ForegroundColor Gray
    exit 1
}

$fullPath = (Resolve-Path $ExePath).Path
Write-Host "[1/5] Executable found:" -ForegroundColor Green
Write-Host "      $fullPath" -ForegroundColor Gray
Write-Host ""

# Check if service already exists
Write-Host "[2/5] Checking for existing service..." -ForegroundColor Cyan
$existingService = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue

if ($existingService) {
    Write-Host "      Service already exists. Stopping and removing..." -ForegroundColor Yellow
    
    if ($existingService.Status -eq 'Running') {
        Stop-Service -Name $ServiceName -Force
        Write-Host "      Stopped existing service" -ForegroundColor Gray
        Start-Sleep -Seconds 2
    }
    
    sc.exe delete $ServiceName | Out-Null
    Write-Host "      Removed existing service" -ForegroundColor Gray
    Start-Sleep -Seconds 2
} else {
    Write-Host "      No existing service found" -ForegroundColor Gray
}
Write-Host ""

# Create service
Write-Host "[3/5] Creating Windows Service..." -ForegroundColor Cyan
$createResult = sc.exe create $ServiceName binPath=$fullPath start=auto DisplayName="Sidian Activity Agent" 2>&1

if ($LASTEXITCODE -ne 0) {
    Write-Error "Failed to create service: $createResult"
    exit 1
}
Write-Host "      Service created successfully" -ForegroundColor Gray

# Set description
sc.exe description $ServiceName "Sidian Activity Tracking Agent - Monitors user activity and application usage for productivity analytics" | Out-Null
Write-Host "      Service description set" -ForegroundColor Gray
Write-Host ""

# Start service
Write-Host "[4/5] Starting service..." -ForegroundColor Cyan
$startResult = sc.exe start $ServiceName 2>&1

if ($LASTEXITCODE -ne 0) {
    Write-Error "Failed to start service: $startResult"
    Write-Host ""
    Write-Host "Troubleshooting:" -ForegroundColor Yellow
    Write-Host "  - Check Event Viewer: eventvwr.msc" -ForegroundColor Gray
    Write-Host "  - View recent errors: Get-EventLog -LogName Application -Source $ServiceName -Newest 10" -ForegroundColor Gray
    exit 1
}
Write-Host "      Service started" -ForegroundColor Gray
Write-Host ""

# Wait for service to stabilize
Start-Sleep -Seconds 3

# Verify service is running
Write-Host "[5/5] Verifying installation..." -ForegroundColor Cyan
$service = Get-Service -Name $ServiceName

if ($service.Status -eq 'Running') {
    Write-Host "      Status: Running ✓" -ForegroundColor Green
    Write-Host ""
    Write-Host "=====================================" -ForegroundColor Green
    Write-Host "  Installation Successful!          " -ForegroundColor Green
    Write-Host "=====================================" -ForegroundColor Green
    Write-Host ""
    Write-Host "Service Details:" -ForegroundColor Cyan
    Write-Host "  Name:        $ServiceName" -ForegroundColor Gray
    Write-Host "  Display:     Sidian Activity Agent" -ForegroundColor Gray
    Write-Host "  Status:      Running" -ForegroundColor Gray
    Write-Host "  Startup:     Automatic" -ForegroundColor Gray
    Write-Host ""
    Write-Host "Log Directory:" -ForegroundColor Cyan
    Write-Host "  $env:ProgramData\SidianAgent\logs" -ForegroundColor Gray
    Write-Host ""
    Write-Host "Next Steps:" -ForegroundColor Cyan
    Write-Host "  1. Wait 30 seconds for initial events to be captured" -ForegroundColor Gray
    Write-Host "  2. View logs:" -ForegroundColor Gray
    Write-Host "     Get-Content `"$env:ProgramData\SidianAgent\logs\activity-*.jsonl`" -Tail 10" -ForegroundColor DarkGray
    Write-Host ""
    Write-Host "  3. Monitor service:" -ForegroundColor Gray
    Write-Host "     Get-Service $ServiceName" -ForegroundColor DarkGray
    Write-Host ""
    Write-Host "  4. View event log:" -ForegroundColor Gray
    Write-Host "     Get-EventLog -LogName Application -Source $ServiceName -Newest 10" -ForegroundColor DarkGray
    Write-Host ""
} else {
    Write-Warning "Service installed but not running. Status: $($service.Status)"
    Write-Host ""
    Write-Host "Troubleshooting:" -ForegroundColor Yellow
    Write-Host "  Check Event Log:" -ForegroundColor Gray
    Write-Host "    Get-EventLog -LogName Application -Source $ServiceName -Newest 10 | Format-List" -ForegroundColor DarkGray
    Write-Host ""
    Write-Host "  Try starting manually:" -ForegroundColor Gray
    Write-Host "    Start-Service $ServiceName" -ForegroundColor DarkGray
    Write-Host ""
    exit 1
}



