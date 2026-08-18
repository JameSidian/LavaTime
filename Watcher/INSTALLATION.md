# Installation Guide - Sidian Activity Agent

Complete step-by-step installation instructions for the Sidian Activity Agent Windows Service.

## Prerequisites

1. **Windows 10 or Windows 11** (64-bit)
2. **.NET 8 SDK** (for building) or **.NET 8 Runtime** (for running pre-built binaries)
   - Download from: https://dotnet.microsoft.com/download/dotnet/8.0
3. **Administrator privileges** on the target machine
4. **PowerShell 5.1 or later** (comes with Windows 10/11)

## Installation Methods

### Method 1: Build and Install from Source (Recommended for Development)

#### Step 1: Clone or Download the Repository

```powershell
cd "C:\Projects"
# If using git:
git clone https://github.com/yourorg/sidian-agent.git
cd sidian-agent
```

#### Step 2: Build the Project

```powershell
cd src
dotnet restore
dotnet build -c Release
```

#### Step 3: Publish Self-Contained Executable

This creates a single executable with all dependencies bundled:

```powershell
dotnet publish -c Release -r win-x64 --self-contained true /p:PublishSingleFile=true -o ..\publish
```

The output will be in: `publish\SidianAgent.exe`

#### Step 4: Install as Windows Service

Open **PowerShell as Administrator**:

```powershell
# Navigate to the publish folder
cd C:\Projects\sidian-agent\publish

# Verify the executable exists
Test-Path .\SidianAgent.exe

# Create the service
sc.exe create SidianActivityAgent `
    binPath="$(Get-Location)\SidianAgent.exe" `
    start=auto `
    DisplayName="Sidian Activity Agent"

# Set description
sc.exe description SidianActivityAgent "Sidian Activity Tracking Agent - Monitors user activity and application usage for productivity analytics"

# Grant Log On as a Service rights (if needed)
# This is usually automatic, but if you encounter issues:
# secpol.msc -> Local Policies -> User Rights Assignment -> Log on as a service

# Start the service
sc.exe start SidianActivityAgent

# Verify it's running
sc.exe query SidianActivityAgent
```

Expected output:
```
SERVICE_NAME: SidianActivityAgent
        TYPE               : 10  WIN32_OWN_PROCESS
        STATE              : 4  RUNNING
        ...
```

#### Step 5: Verify Logging

```powershell
# Check that log directory was created
Test-Path "$env:ProgramData\SidianAgent\logs"

# Wait a few seconds, then view the logs
Start-Sleep -Seconds 30
Get-Content "$env:ProgramData\SidianAgent\logs\activity-*.jsonl" -Tail 5
```

---

### Method 2: Install Pre-Built Binary (Production Deployment)

If you have a pre-built `SidianAgent.exe`:

#### Step 1: Copy Executable to Target Location

```powershell
# Create installation directory
$installDir = "C:\Program Files\SidianAgent"
New-Item -ItemType Directory -Force -Path $installDir

# Copy the executable (adjust source path as needed)
Copy-Item ".\SidianAgent.exe" -Destination $installDir
```

#### Step 2: Install as Service

```powershell
# Run as Administrator
sc.exe create SidianActivityAgent `
    binPath="C:\Program Files\SidianAgent\SidianAgent.exe" `
    start=auto `
    DisplayName="Sidian Activity Agent"

sc.exe description SidianActivityAgent "Sidian Activity Tracking Agent"
sc.exe start SidianActivityAgent
```

---

## Automated Installation Script

Save this as `install-service.ps1`:

```powershell
#Requires -RunAsAdministrator

param(
    [Parameter(Mandatory=$false)]
    [string]$ExePath = ".\SidianAgent.exe",
    
    [Parameter(Mandatory=$false)]
    [string]$ServiceName = "SidianActivityAgent"
)

$ErrorActionPreference = "Stop"

Write-Host "=== Sidian Activity Agent Installation ===" -ForegroundColor Cyan
Write-Host ""

# Verify executable exists
if (-not (Test-Path $ExePath)) {
    Write-Error "Executable not found at: $ExePath"
    exit 1
}

$fullPath = (Resolve-Path $ExePath).Path
Write-Host "Executable path: $fullPath" -ForegroundColor Green

# Check if service already exists
$existingService = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue

if ($existingService) {
    Write-Host "Service already exists. Stopping and removing..." -ForegroundColor Yellow
    
    if ($existingService.Status -eq 'Running') {
        Stop-Service -Name $ServiceName -Force
        Start-Sleep -Seconds 2
    }
    
    sc.exe delete $ServiceName
    Start-Sleep -Seconds 2
}

# Create service
Write-Host "Creating service..." -ForegroundColor Cyan
sc.exe create $ServiceName binPath=$fullPath start=auto DisplayName="Sidian Activity Agent"

if ($LASTEXITCODE -ne 0) {
    Write-Error "Failed to create service"
    exit 1
}

# Set description
sc.exe description $ServiceName "Sidian Activity Tracking Agent - Monitors user activity and application usage"

# Start service
Write-Host "Starting service..." -ForegroundColor Cyan
sc.exe start $ServiceName

if ($LASTEXITCODE -ne 0) {
    Write-Error "Failed to start service"
    exit 1
}

# Wait a moment for service to start
Start-Sleep -Seconds 3

# Verify service is running
$service = Get-Service -Name $ServiceName
if ($service.Status -eq 'Running') {
    Write-Host ""
    Write-Host "✓ Service installed and running successfully!" -ForegroundColor Green
    Write-Host ""
    Write-Host "Log directory: $env:ProgramData\SidianAgent\logs" -ForegroundColor Gray
    Write-Host "View logs: Get-Content `"$env:ProgramData\SidianAgent\logs\activity-*.jsonl`" -Tail 10" -ForegroundColor Gray
} else {
    Write-Warning "Service installed but not running. Status: $($service.Status)"
    Write-Host "Check Event Log for errors: Get-EventLog -LogName Application -Source $ServiceName -Newest 10"
}
```

Usage:

```powershell
# From the publish directory
.\install-service.ps1

# Or specify custom path
.\install-service.ps1 -ExePath "C:\MyPath\SidianAgent.exe"
```

---

## Uninstallation Script

Save this as `uninstall-service.ps1`:

```powershell
#Requires -RunAsAdministrator

param(
    [Parameter(Mandatory=$false)]
    [string]$ServiceName = "SidianActivityAgent",
    
    [Parameter(Mandatory=$false)]
    [switch]$RemoveLogs
)

$ErrorActionPreference = "Stop"

Write-Host "=== Sidian Activity Agent Uninstallation ===" -ForegroundColor Cyan
Write-Host ""

# Check if service exists
$service = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue

if (-not $service) {
    Write-Warning "Service '$ServiceName' not found"
    exit 0
}

# Stop service if running
if ($service.Status -eq 'Running') {
    Write-Host "Stopping service..." -ForegroundColor Yellow
    Stop-Service -Name $ServiceName -Force
    Start-Sleep -Seconds 2
}

# Delete service
Write-Host "Removing service..." -ForegroundColor Cyan
sc.exe delete $ServiceName

if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ Service removed successfully" -ForegroundColor Green
} else {
    Write-Error "Failed to remove service"
    exit 1
}

# Optionally remove logs
if ($RemoveLogs) {
    $logDir = "$env:ProgramData\SidianAgent"
    if (Test-Path $logDir) {
        Write-Host "Removing log directory..." -ForegroundColor Yellow
        Remove-Item -Recurse -Force $logDir
        Write-Host "✓ Logs removed" -ForegroundColor Green
    }
} else {
    Write-Host ""
    Write-Host "Logs preserved at: $env:ProgramData\SidianAgent\logs" -ForegroundColor Gray
    Write-Host "To remove logs, run: Remove-Item -Recurse '$env:ProgramData\SidianAgent'" -ForegroundColor Gray
}

Write-Host ""
Write-Host "Uninstallation complete" -ForegroundColor Green
```

Usage:

```powershell
# Uninstall but keep logs
.\uninstall-service.ps1

# Uninstall and remove all logs
.\uninstall-service.ps1 -RemoveLogs
```

---

## Deployment to Multiple Machines

### Using PowerShell Remoting

```powershell
# Enable remoting on target machines (run on each machine once)
Enable-PSRemoting -Force

# Deploy from admin machine
$computers = @("PC1", "PC2", "PC3")
$sourcePath = "\\fileserver\share\SidianAgent.exe"

foreach ($computer in $computers) {
    Write-Host "Deploying to $computer..." -ForegroundColor Cyan
    
    Invoke-Command -ComputerName $computer -ScriptBlock {
        param($exePath)
        
        $installDir = "C:\Program Files\SidianAgent"
        New-Item -ItemType Directory -Force -Path $installDir | Out-Null
        Copy-Item $exePath -Destination "$installDir\SidianAgent.exe"
        
        sc.exe create SidianActivityAgent `
            binPath="$installDir\SidianAgent.exe" `
            start=auto `
            DisplayName="Sidian Activity Agent"
        
        sc.exe start SidianActivityAgent
    } -ArgumentList $sourcePath
    
    Write-Host "✓ Deployed to $computer" -ForegroundColor Green
}
```

### Using Group Policy / SCCM

1. Build the MSI installer (requires WiX Toolset)
2. Deploy via Group Policy Software Installation
3. Configure startup script to install service

---

## Troubleshooting Installation

### Error: "Access Denied"

**Solution**: Ensure you're running PowerShell as Administrator

```powershell
# Check if running as admin
([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
```

### Error: "Service marked for deletion"

**Solution**: Reboot the machine or wait a few minutes

```powershell
# Force cleanup
sc.exe delete SidianActivityAgent
Restart-Computer -Force
```

### Service Starts Then Stops Immediately

**Solution**: Check Event Log for errors

```powershell
Get-EventLog -LogName Application -Source SidianActivityAgent -Newest 10 | Format-List
```

Common causes:
- Missing .NET 8 runtime
- Incorrect executable path
- Insufficient permissions

### Cannot Create Log Directory

**Solution**: Manually create with proper permissions

```powershell
$logDir = "$env:ProgramData\SidianAgent\logs"
New-Item -ItemType Directory -Force -Path $logDir
icacls $logDir /grant "NT AUTHORITY\LOCAL SERVICE:(OI)(CI)F"
```

---

## Verification Checklist

After installation, verify:

- [ ] Service is listed: `Get-Service SidianActivityAgent`
- [ ] Service is running: `(Get-Service SidianActivityAgent).Status -eq 'Running'`
- [ ] Log directory exists: `Test-Path "$env:ProgramData\SidianAgent\logs"`
- [ ] Events are being logged: `Get-Content "$env:ProgramData\SidianAgent\logs\activity-*.jsonl" -Tail 5`
- [ ] Service survives reboot: `Restart-Computer` (optional)

---

## Next Steps

- Configure capture intervals (see README.md)
- Set up log rotation/cleanup
- Monitor service health
- Plan cloud sync integration

---

## Support

For installation issues:
- Check Event Viewer: `eventvwr.msc`
- Review logs: `$env:ProgramData\SidianAgent\logs`
- Contact: support@sidian.com



