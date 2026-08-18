# Sidian Activity Agent

A production-grade Windows activity tracking agent that monitors user behavior and application usage in real-time.

## Overview

The Sidian Activity Agent is a silent background service that:
- Tracks the active window every 10 seconds
- Captures application name, window title, and document paths
- Logs all activity to local JSON files (with future cloud sync capability)
- Runs automatically on system startup
- Uses minimal system resources

## Features

✅ **Windows Service** - Runs silently in the background, auto-starts on boot  
✅ **Win32 API Integration** - Native Windows APIs for accurate window tracking  
✅ **Document Path Extraction** - Intelligently extracts file paths from Office, Visual Studio, Notepad, Adobe, and more  
✅ **Idle Detection** - Tracks user idle time using `GetLastInputInfo`  
✅ **Rolling JSON Logs** - Daily log files in JSON Lines format  
✅ **Crash Resistant** - Gracefully handles errors without crashing  
✅ **Machine Fingerprinting** - Unique, stable machine IDs based on hardware  
✅ **Extensible Architecture** - Ready for future Mac/Linux support and plugin integrations  

## Architecture

```
/src
  /Core                      # Platform-agnostic core logic
    ActivityEvent.cs         # Event data model
    IEventCollector.cs       # Collector interface
    EventBatcher.cs          # Batches events for efficient I/O
    JsonLogWriter.cs         # Writes to local JSON log files
    MachineInfo.cs           # Machine ID and user info
  
  /Windows                   # Windows-specific implementations
    Win32Interop.cs          # P/Invoke declarations
    Win32EventCollector.cs   # Captures window/process info
    ActivityCollectorService.cs  # Background service
  
  Program.cs                 # Service entry point
  SidianAgent.csproj         # Project file
```

### Future Extensions

The architecture is designed to support:
- **/Mac** - macOS agent using Accessibility APIs
- **/Linux** - Linux agent using X11/Wayland
- **Plugins** - Revit API monitor, ETABS event listener, Excel add-in sync

## Requirements

- **Windows 10/11** (x64)
- **.NET 8 Runtime** (or SDK for development)
- **Administrator privileges** for installation

## Quick Start

### 1. Build the Service

```powershell
cd src
dotnet build -c Release
```

### 2. Publish (Self-Contained)

```powershell
dotnet publish -c Release -r win-x64 --self-contained true /p:PublishSingleFile=true
```

The executable will be in: `src\bin\Release\net8.0-windows\win-x64\publish\SidianAgent.exe`

### 3. Install as Windows Service

Run PowerShell **as Administrator**:

```powershell
# Navigate to the publish folder
cd src\bin\Release\net8.0-windows\win-x64\publish

# Create the Windows Service
sc.exe create SidianActivityAgent binPath="$(Get-Location)\SidianAgent.exe" start=auto

# Set service description
sc.exe description SidianActivityAgent "Sidian Activity Tracking Agent - Monitors user activity and application usage"

# Start the service
sc.exe start SidianActivityAgent
```

### 4. Verify It's Running

```powershell
# Check service status
sc.exe query SidianActivityAgent

# View logs
Get-Content "$env:ProgramData\SidianAgent\logs\activity-*.jsonl" -Tail 10
```

## Development

### Run in Console Mode (for debugging)

```powershell
cd src
dotnet run
```

Press `Ctrl+C` to stop.

### Run as Service in Development

```powershell
# Build first
dotnet build -c Debug

# Install service pointing to Debug build
sc.exe create SidianActivityAgent binPath="$(Get-Location)\bin\Debug\net8.0-windows\SidianAgent.exe" start=demand

# Start
sc.exe start SidianActivityAgent

# View logs in real-time
Get-Content "$env:ProgramData\SidianAgent\logs\activity-*.jsonl" -Wait
```

## Log Files

Logs are written to:
```
C:\ProgramData\SidianAgent\logs\activity-YYYY-MM-DD.jsonl
```

Each line is a JSON event:

```json
{
  "timestamp": "2025-11-24T10:30:00.123Z",
  "machineId": "a3f5e8d9c2b1a0f6e4d3c2b1a0f9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b3a2f1",
  "sessionUser": "james.hinsperger",
  "application": "WINWORD.EXE",
  "processPath": "C:\\Program Files\\Microsoft Office\\root\\Office16\\WINWORD.EXE",
  "windowTitle": "ProjectProposal.docx - Word",
  "documentPath": "ProjectProposal.docx",
  "processId": 12345,
  "idleTimeMs": 500
}
```

## Service Management

### Check Status
```powershell
sc.exe query SidianActivityAgent
# or
Get-Service SidianActivityAgent
```

### Start Service
```powershell
sc.exe start SidianActivityAgent
# or
Start-Service SidianActivityAgent
```

### Stop Service
```powershell
sc.exe stop SidianActivityAgent
# or
Stop-Service SidianActivityAgent
```

### Restart Service
```powershell
Restart-Service SidianActivityAgent
```

### Uninstall Service
```powershell
sc.exe stop SidianActivityAgent
sc.exe delete SidianActivityAgent
```

### View Windows Event Logs
```powershell
Get-EventLog -LogName Application -Source SidianActivityAgent -Newest 20
```

## Configuration

Currently, configuration is hardcoded in `Program.cs`:

- **Capture Interval**: 10 seconds
- **Batch Size**: 50 events
- **Flush Interval**: 5 minutes
- **Log Directory**: `%ProgramData%\SidianAgent\logs`

To change these, edit the values in `Program.cs` and rebuild.

## Future Enhancements

### Cloud Integration

The architecture includes TODO markers where cloud sync will be added:

```csharp
// In JsonLogWriter.cs
// TODO: Replace file writing with HTTP upload
await _httpClient.PostAsJsonAsync("https://api.sidian.com/events", events);
```

### Planned Features

- [ ] Cloud sync to backend API
- [ ] Configurable capture intervals
- [ ] Screenshot capture on demand
- [ ] Application-specific plugins:
  - [ ] Revit event listener
  - [ ] ETABS API monitor
  - [ ] Excel add-in activity sync
- [ ] macOS support
- [ ] Linux support
- [ ] Web dashboard for analytics

## Troubleshooting

### Service Won't Start

1. Check Windows Event Log:
   ```powershell
   Get-EventLog -LogName Application -Source SidianActivityAgent -Newest 10
   ```

2. Verify executable path:
   ```powershell
   sc.exe qc SidianActivityAgent
   ```

3. Run in console mode to see errors:
   ```powershell
   cd src\bin\Release\net8.0-windows\win-x64\publish
   .\SidianAgent.exe
   ```

### No Events Being Logged

1. Check if log directory is writable:
   ```powershell
   Test-Path "$env:ProgramData\SidianAgent\logs"
   ```

2. Verify service is running:
   ```powershell
   Get-Service SidianActivityAgent
   ```

3. Check for errors in Event Log

### High CPU Usage

The agent is designed to be lightweight. If you see high CPU:
- Increase the capture interval (default: 10 seconds)
- Check for runaway processes being monitored
- Review Event Log for error loops

## Security Considerations

- The agent requires `QueryLimitedInformation` access to processes
- It does **not** capture:
  - Keyboard input
  - Mouse movements (only idle time)
  - Screen content (unless screenshot feature is enabled in the future)
  - Password fields
- All data is stored locally until cloud sync is implemented
- Machine IDs are one-way hashed (SHA256)

## Performance

- **CPU**: < 0.1% average
- **Memory**: ~30-50 MB
- **Disk**: ~1-5 MB per day (depending on activity)

## License

© 2025 Sidian. All rights reserved.

## Support

For issues or questions, contact: support@sidian.com



