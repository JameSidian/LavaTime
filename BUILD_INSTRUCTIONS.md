# Build & Deploy Instructions

Step-by-step guide to build and deploy the Sidian Activity Agent.

---

## Prerequisites

### Required
- **Windows 10/11** (64-bit)
- **.NET 8 SDK** - Download from: https://dotnet.microsoft.com/download/dotnet/8.0
- **PowerShell 5.1+** (included with Windows)
- **Administrator access** (for service installation)

### Optional
- **Visual Studio 2022** (for IDE development)
- **VS Code** with C# extension

---

## Method 1: Automated Build (Recommended)

### Step 1: Build

```powershell
# Open PowerShell in the project root
cd "C:\Path\To\Agenttracker"

# Run the build script
.\scripts\build-and-publish.ps1
```

Expected output:
```
=====================================
  Sidian Activity Agent Builder
=====================================

[1/4] Verifying .NET SDK...
      .NET SDK version: 8.0.x
[2/4] Restoring NuGet packages...
      Packages restored ✓
[3/4] Building project (Release)...
      Build succeeded ✓
[4/4] Publishing self-contained executable...
      Publish succeeded ✓

Output: publish\SidianAgent.exe (70-80 MB)
```

### Step 2: Install

```powershell
# Run as Administrator
cd publish
..\scripts\install-service.ps1
```

Expected output:
```
=====================================
  Sidian Activity Agent Installer
=====================================

[1/5] Executable found: C:\...\SidianAgent.exe
[2/5] Checking for existing service...
[3/5] Creating Windows Service...
[4/5] Starting service...
[5/5] Verifying installation...

Installation Successful!
```

### Step 3: Verify

```powershell
# Check service status
Get-Service SidianActivityAgent

# Wait 30 seconds, then view logs
Get-Content "$env:ProgramData\SidianAgent\logs\activity-*.jsonl" -Tail 5
```

---

## Method 2: Manual Build

### Step 1: Restore Dependencies

```powershell
cd src
dotnet restore
```

### Step 2: Build

```powershell
# Debug build (for development)
dotnet build -c Debug

# Release build (for production)
dotnet build -c Release
```

### Step 3: Publish Self-Contained

```powershell
dotnet publish -c Release -r win-x64 --self-contained true /p:PublishSingleFile=true -o ..\publish
```

This creates: `publish\SidianAgent.exe` (~70-80 MB, includes .NET runtime)

### Step 4: Install Manually

```powershell
# As Administrator
cd ..\publish

# Create service
sc.exe create SidianActivityAgent binPath="$(Get-Location)\SidianAgent.exe" start=auto

# Set description
sc.exe description SidianActivityAgent "Sidian Activity Tracking Agent"

# Start service
sc.exe start SidianActivityAgent

# Verify
sc.exe query SidianActivityAgent
```

---

## Method 3: Development Mode (Console)

For debugging and testing without installing as a service.

```powershell
cd src

# Run directly in console
dotnet run

# Or run the built executable
cd bin\Debug\net8.0-windows
.\SidianAgent.exe
```

Press `Ctrl+C` to stop.

**Advantages:**
- See console output in real-time
- Easy to debug
- No service installation needed

**Disadvantages:**
- Doesn't auto-start on boot
- Stops when you close the console

---

## Visual Studio Build

### Step 1: Open Solution

```powershell
# Create a solution file
cd src
dotnet new sln -n SidianAgent
dotnet sln add SidianAgent.csproj
```

Open `SidianAgent.sln` in Visual Studio 2022.

### Step 2: Build

- **Menu**: Build → Build Solution (Ctrl+Shift+B)
- **Or**: Right-click project → Publish → Configure publish profile

### Step 3: Run/Debug

- **F5**: Run with debugger attached
- **Ctrl+F5**: Run without debugger

---

## Deployment to Other Machines

### Option A: Copy Published Executable

1. Build on development machine:
   ```powershell
   .\scripts\build-and-publish.ps1
   ```

2. Copy `publish\SidianAgent.exe` to target machine

3. On target machine (as Admin):
   ```powershell
   # Place in program files
   $installDir = "C:\Program Files\SidianAgent"
   New-Item -ItemType Directory -Force -Path $installDir
   Copy-Item SidianAgent.exe -Destination $installDir
   
   # Install service
   sc.exe create SidianActivityAgent binPath="$installDir\SidianAgent.exe" start=auto
   sc.exe start SidianActivityAgent
   ```

### Option B: Network Share Deployment

```powershell
# Place executable on network share
\\fileserver\share\SidianAgent\SidianAgent.exe

# Deploy to multiple machines
$computers = @("PC1", "PC2", "PC3")
foreach ($computer in $computers) {
    Invoke-Command -ComputerName $computer -ScriptBlock {
        # Copy and install
        Copy-Item "\\fileserver\share\SidianAgent\SidianAgent.exe" -Destination "C:\Program Files\SidianAgent\"
        sc.exe create SidianActivityAgent binPath="C:\Program Files\SidianAgent\SidianAgent.exe" start=auto
        sc.exe start SidianActivityAgent
    }
}
```

---

## Build Configurations

### Debug vs Release

| Feature | Debug | Release |
|---------|-------|---------|
| Optimizations | No | Yes |
| Size | Larger | Smaller |
| Symbols (.pdb) | Yes | Optional |
| Performance | Slower | Faster |
| Use Case | Development | Production |

### Self-Contained vs Framework-Dependent

| Feature | Self-Contained | Framework-Dependent |
|---------|----------------|---------------------|
| Size | ~70-80 MB | ~200 KB |
| Requires .NET Runtime | No | Yes |
| Deployment | Single file | Multi-file |
| Recommended | Production | Development |

**Current default**: Self-contained, single-file

---

## Post-Installation Checklist

After installation, verify:

- [ ] Service exists: `Get-Service SidianActivityAgent`
- [ ] Service is running: `(Get-Service SidianActivityAgent).Status -eq 'Running'`
- [ ] Log directory created: `Test-Path "$env:ProgramData\SidianAgent\logs"`
- [ ] Events being captured: View log files after 30 seconds
- [ ] Windows Event Log has no errors: `Get-EventLog -LogName Application -Source SidianActivityAgent`
- [ ] Service survives reboot (optional): Restart machine and check

---

## Uninstallation

### Automated

```powershell
# Run as Administrator
.\scripts\uninstall-service.ps1

# With log removal
.\scripts\uninstall-service.ps1 -RemoveLogs
```

### Manual

```powershell
# Stop service
Stop-Service SidianActivityAgent

# Remove service
sc.exe delete SidianActivityAgent

# Optional: Remove logs
Remove-Item -Recurse -Force "$env:ProgramData\SidianAgent"

# Optional: Remove executable
Remove-Item -Recurse -Force "C:\Program Files\SidianAgent"
```

---

## Build Troubleshooting

### Error: "SDK not found"

**Problem**: .NET 8 SDK not installed

**Solution**:
```powershell
# Check installed SDKs
dotnet --list-sdks

# If .NET 8 not listed, download from:
# https://dotnet.microsoft.com/download/dotnet/8.0
```

### Error: "Package restore failed"

**Problem**: NuGet sources unreachable

**Solution**:
```powershell
# Check NuGet sources
dotnet nuget list source

# Clear NuGet cache
dotnet nuget locals all --clear

# Restore again
dotnet restore --force
```

### Error: "Cannot create service" (Access Denied)

**Problem**: Not running as Administrator

**Solution**:
```powershell
# Check if running as admin
([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

# If false, restart PowerShell as Administrator
```

### Error: "Service won't start"

**Problem**: Missing dependencies or permissions

**Solution**:
```powershell
# Run in console mode to see errors
cd publish
.\SidianAgent.exe

# Check Event Log
Get-EventLog -LogName Application -Source SidianActivityAgent -Newest 5
```

---

## Performance Testing

After installation, monitor performance:

```powershell
# CPU usage
Get-Process SidianAgent | Select-Object CPU, WorkingSet64

# Memory usage (MB)
$proc = Get-Process SidianAgent
[math]::Round($proc.WorkingSet64 / 1MB, 2)

# Log file size
Get-ChildItem "$env:ProgramData\SidianAgent\logs" -Recurse | Measure-Object -Property Length -Sum
```

Expected:
- **CPU**: < 0.1% average
- **Memory**: 30-50 MB
- **Disk**: 1-5 MB/day

---

## Continuous Integration (CI/CD)

### GitHub Actions Example

```yaml
name: Build Sidian Agent

on: [push, pull_request]

jobs:
  build:
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup .NET
        uses: actions/setup-dotnet@v3
        with:
          dotnet-version: 8.0.x
      
      - name: Restore
        run: dotnet restore src/SidianAgent.csproj
      
      - name: Build
        run: dotnet build src/SidianAgent.csproj -c Release
      
      - name: Publish
        run: dotnet publish src/SidianAgent.csproj -c Release -r win-x64 --self-contained true /p:PublishSingleFile=true -o publish
      
      - name: Upload Artifact
        uses: actions/upload-artifact@v3
        with:
          name: SidianAgent
          path: publish/SidianAgent.exe
```

---

## Next Steps

1. ✅ Build and install the service
2. 📊 Verify events are being captured
3. 🔧 Customize capture intervals if needed (edit `ActivityCollectorService.cs`)
4. 🌐 Prepare cloud integration (see TODO markers)
5. 🔌 Add application-specific plugins
6. 🍎 Port to macOS (`/src/Mac` directory)

---

## Support & Documentation

- **Quick Start**: `QUICKSTART.md`
- **Full Documentation**: `README.md`
- **Installation Guide**: `INSTALLATION.md`
- **Project Structure**: `PROJECT_STRUCTURE.md`
- **Sample Event**: `sample-event.json`

For issues: support@sidian.com



