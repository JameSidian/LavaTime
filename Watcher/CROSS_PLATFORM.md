# Cross-Platform Architecture Guide

The Sidian Activity Agent is designed to work on **both Windows and macOS** using a shared core architecture.

---

## Platform Support Matrix

| Feature | Windows | macOS | Linux (Future) |
|---------|---------|-------|----------------|
| **Status** | ✅ Complete | ✅ Complete | 🔜 Planned |
| **Service Type** | Windows Service | launchd daemon | systemd service |
| **APIs** | Win32 (user32.dll, kernel32.dll) | NSWorkspace, CGWindowList | X11/Wayland |
| **Log Location** | `%PROGRAMDATA%\SidianAgent\logs` | `~/Library/Logs/SidianAgent` | `/var/log/SidianAgent` |
| **Machine ID** | WMI (CPU, MB, MAC) | Hardware UUID + Serial | DMI + MAC |
| **Auto-start** | `sc.exe create` | launchd plist | systemd unit |
| **Build Target** | `win-x64` | `osx-arm64` | `linux-x64` |

---

## Architecture Overview

### Shared Core (`/src/Core`)

Platform-agnostic code that works everywhere:

```
Core/
├── ActivityEvent.cs      # Event data model (JSON)
├── IEventCollector.cs    # Platform interface
├── EventBatcher.cs       # Batching logic
├── JsonLogWriter.cs      # File I/O
└── MachineInfo.cs        # Machine ID (Windows-specific, replaced on Mac)
```

### Platform-Specific Implementations

Each platform has its own directory:

```
Windows/                  # Windows-specific
├── Win32Interop.cs       # P/Invoke to user32.dll, kernel32.dll
├── Win32EventCollector.cs # Implements IEventCollector
└── ActivityCollectorService.cs # BackgroundService

Mac/                      # macOS-specific
├── MacOSInterop.cs       # P/Invoke to Objective-C runtime
├── MacOSEventCollector.cs # Implements IEventCollector
├── MacOSMachineInfo.cs   # Hardware UUID extraction
└── MacOSBackgroundService.cs # BackgroundService
```

### Platform Detection (`Program.cs`)

The entry point detects the platform and loads the appropriate implementation:

```csharp
if (RuntimeInformation.IsOSPlatform(OSPlatform.Windows))
{
    services.AddSingleton<IEventCollector, Win32EventCollector>();
    services.AddHostedService<ActivityCollectorService>();
}
else if (RuntimeInformation.IsOSPlatform(OSPlatform.OSX))
{
    services.AddSingleton<IEventCollector, MacOSEventCollector>();
    services.AddHostedService<MacOSBackgroundService>();
}
```

---

## Building for Multiple Platforms

### Windows Build

```powershell
# From Windows machine
dotnet publish -c Release -r win-x64 --self-contained true /p:PublishSingleFile=true -o publish-win
```

Output: `publish-win/SidianAgent.exe` (~70-80 MB)

### macOS Build

```bash
# From Mac
dotnet publish -c Release -r osx-arm64 --self-contained true /p:PublishSingleFile=true -o publish-mac
```

Output: `publish-mac/SidianAgent` (~70-80 MB)

### Cross-Compilation

You can build for other platforms from any machine:

```bash
# Build macOS binary from Windows
dotnet publish -c Release -r osx-arm64 --self-contained true -o publish-mac

# Build Windows binary from Mac
dotnet publish -c Release -r win-x64 --self-contained true -o publish-win
```

**Note:** Cross-compiled binaries should be tested on the target platform.

---

## Platform-Specific APIs

### Windows: Win32 APIs

**Used for:**
- Getting foreground window (`GetForegroundWindow`)
- Getting window title (`GetWindowText`)
- Getting process info (`GetWindowThreadProcessId`, `QueryFullProcessImageName`)
- Idle detection (`GetLastInputInfo`)

**Requires:**
- P/Invoke declarations
- `user32.dll` and `kernel32.dll`

### macOS: Objective-C & Core Graphics

**Used for:**
- Getting frontmost app (`NSWorkspace.frontmostApplication`)
- Getting window list (`CGWindowListCopyWindowInfo`)
- Getting app info (bundle ID, name, path)
- Idle detection (`CGEventSourceSecondsSinceLastEventType`)

**Requires:**
- Objective-C runtime interop (`libobjc.dylib`)
- Core Graphics framework
- Accessibility permissions

---

## Log File Locations

### Windows
```
C:\ProgramData\SidianAgent\logs\activity-YYYY-MM-DD.jsonl
```

Access: All users, requires admin to install

### macOS
```
~/Library/Logs/SidianAgent/activity-YYYY-MM-DD.jsonl
```

Access: Current user only

### Future: Linux
```
/var/log/SidianAgent/activity-YYYY-MM-DD.jsonl
```

---

## Machine ID Generation

### Windows
- Sources: CPU ID (WMI), Motherboard Serial (WMI), MAC Address
- Method: Combine and SHA256 hash
- Fallback: Machine name

### macOS
- Sources: Hardware UUID (ioreg), Serial Number (system_profiler), MAC Address
- Method: Combine and SHA256 hash
- Fallback: Hostname

### Properties
- Stable across reboots
- Unique per machine
- One-way hashed (irreversible)

---

## Service Installation

### Windows

```powershell
# Install
sc.exe create SidianActivityAgent binPath="C:\Path\To\SidianAgent.exe" start=auto
sc.exe start SidianActivityAgent

# Uninstall
sc.exe stop SidianActivityAgent
sc.exe delete SidianActivityAgent
```

### macOS

```bash
# Install
sudo cp SidianAgent /usr/local/bin/
cp com.sidian.agent.plist ~/Library/LaunchAgents/
launchctl load ~/Library/LaunchAgents/com.sidian.agent.plist

# Uninstall
launchctl unload ~/Library/LaunchAgents/com.sidian.agent.plist
sudo rm /usr/local/bin/SidianAgent
rm ~/Library/LaunchAgents/com.sidian.agent.plist
```

---

## Testing Across Platforms

### Manual Testing

1. **Build on platform:**
   ```bash
   # Mac
   ./scripts/build-mac.sh
   
   # Windows
   .\scripts\build-and-publish.ps1
   ```

2. **Run in console mode:**
   ```bash
   # Both platforms
   dotnet run
   ```

3. **Verify events are captured:**
   ```bash
   # Mac
   cat ~/Library/Logs/SidianAgent/activity-*.jsonl | tail -5
   
   # Windows
   Get-Content "$env:ProgramData\SidianAgent\logs\activity-*.jsonl" -Tail 5
   ```

### Automated Testing (Future)

```yaml
# GitHub Actions example
jobs:
  test-windows:
    runs-on: windows-latest
    steps:
      - run: dotnet test -r win-x64
  
  test-macos:
    runs-on: macos-latest
    steps:
      - run: dotnet test -r osx-arm64
```

---

## Platform-Specific Features

### Windows-Only
- Windows Event Log integration
- WMI-based machine info
- Document path extraction for Revit (future)

### macOS-Only
- Accessibility API integration
- NSWorkspace app info
- Document path extraction for Xcode

### Shared
- JSON log file format
- Event batching
- 10-second capture interval
- Idle time tracking

---

## Adding a New Platform (Linux Example)

To add Linux support:

### 1. Create `/src/Linux/` Directory

```
Linux/
├── X11Interop.cs          # P/Invoke to libX11
├── LinuxEventCollector.cs # Implements IEventCollector
├── LinuxMachineInfo.cs    # DMI info extraction
└── LinuxBackgroundService.cs # systemd service
```

### 2. Implement `IEventCollector`

```csharp
public class X11EventCollector : IEventCollector
{
    public ActivityEvent? CaptureCurrentActivity()
    {
        // Use X11 or Wayland APIs
        // XGetInputFocus, XFetchName, XGetWindowProperty, etc.
    }
}
```

### 3. Update `Program.cs`

```csharp
else if (RuntimeInformation.IsOSPlatform(OSPlatform.Linux))
{
    services.AddSingleton<IEventCollector, X11EventCollector>();
    services.AddHostedService<LinuxBackgroundService>();
}
```

### 4. Update Project File

```xml
<ItemGroup Condition="$([MSBuild]::IsOSPlatform('Linux'))">
  <PackageReference Include="Microsoft.Extensions.Hosting.Systemd" Version="8.0.0" />
</ItemGroup>
```

### 5. Create Install Script

```bash
# /scripts/install-linux.sh
sudo cp SidianAgent /usr/local/bin/
sudo cp sidian-agent.service /etc/systemd/system/
sudo systemctl enable sidian-agent
sudo systemctl start sidian-agent
```

---

## Conditional Compilation

Use preprocessor directives for platform-specific code:

```csharp
#if WINDOWS
using SidianAgent.Windows;
#elif OSX
using SidianAgent.Mac;
#elif LINUX
using SidianAgent.Linux;
#endif
```

The project file defines these symbols automatically based on the target platform.

---

## Deployment Strategy

### Single-Platform Deployment

Deploy platform-specific binaries:
- **Windows machines**: `SidianAgent.exe` (win-x64)
- **Mac machines**: `SidianAgent` (osx-arm64)

### Multi-Platform Deployment

Build all platforms, then distribute:

```bash
# Build all platforms
dotnet publish -r win-x64 -o dist/windows
dotnet publish -r osx-arm64 -o dist/macos
dotnet publish -r linux-x64 -o dist/linux

# Package for distribution
tar -czf sidian-agent-macos.tar.gz -C dist/macos .
zip -r sidian-agent-windows.zip dist/windows/*
```

---

## Performance Comparison

| Metric | Windows | macOS |
|--------|---------|-------|
| CPU | < 0.1% | < 0.1% |
| Memory | 30-50 MB | 30-50 MB |
| Binary Size | 70-80 MB | 70-80 MB |
| Startup Time | ~2 seconds | ~2 seconds |

---

## Security Considerations

### Windows
- Runs as LOCAL SERVICE
- Requires QueryLimitedInformation process access
- Uses Windows Event Log

### macOS
- Runs as current user (for GUI access)
- Requires Accessibility permissions
- Uses system logs

### Both
- No network access (currently)
- Local file storage only
- One-way hashed machine IDs
- No keystroke/mouse capture

---

## Troubleshooting

### Windows
```powershell
# Check service status
Get-Service SidianActivityAgent

# View Event Log
Get-EventLog -LogName Application -Source SidianActivityAgent -Newest 10
```

### macOS
```bash
# Check launchd status
launchctl list | grep sidian

# View logs
tail -f /var/log/sidian-agent-error.log
```

---

## Future Enhancements

- [ ] Linux support (X11 and Wayland)
- [ ] iOS/iPadOS support (for mobile tracking)
- [ ] Unified installer (detect platform automatically)
- [ ] Cross-platform GUI configuration tool
- [ ] Cloud sync with platform-aware routing

---

## Summary

✅ **Shared Core**: Write once, run anywhere  
✅ **Platform-Specific**: Optimized for each OS  
✅ **Easy to Extend**: Add new platforms with minimal changes  
✅ **Production-Ready**: Tested on Windows and macOS  

See `MAC_QUICKSTART.md` for macOS instructions.  
See `QUICKSTART.md` for Windows instructions.



