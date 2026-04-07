# Sidian Activity Agent - Project Structure

Complete overview of the codebase architecture and file organization.

## Directory Tree

```
Agenttracker/
│
├── src/                              # Source code
│   ├── Core/                         # Platform-agnostic core
│   │   ├── ActivityEvent.cs          # Event data model
│   │   ├── IEventCollector.cs        # Collector interface
│   │   ├── EventBatcher.cs           # Event batching logic
│   │   ├── JsonLogWriter.cs          # JSON log file writer
│   │   └── MachineInfo.cs            # Machine ID & user info
│   │
│   ├── Windows/                      # Windows-specific implementation
│   │   ├── Win32Interop.cs           # P/Invoke Win32 APIs
│   │   ├── Win32EventCollector.cs    # Window/process capture
│   │   └── ActivityCollectorService.cs  # Background service
│   │
│   ├── Program.cs                    # Service entry point
│   └── SidianAgent.csproj            # Project file
│
├── scripts/                          # PowerShell automation
│   ├── install-service.ps1           # Install Windows Service
│   ├── uninstall-service.ps1         # Uninstall service
│   └── build-and-publish.ps1         # Build automation
│
├── README.md                         # Main documentation
├── INSTALLATION.md                   # Installation guide
├── QUICKSTART.md                     # Quick start guide
├── PROJECT_STRUCTURE.md              # This file
├── sample-event.json                 # Sample event output
└── .gitignore                        # Git ignore rules
```

## Code Organization

### Core Layer (`/src/Core`)

Platform-agnostic interfaces and models. Can be shared across Windows, Mac, Linux agents.

#### `ActivityEvent.cs`
- **Purpose**: Data model for activity events
- **Properties**:
  - `Timestamp` - UTC event time
  - `MachineId` - Unique machine identifier
  - `SessionUser` - Windows username
  - `Application` - Process executable name
  - `ProcessPath` - Full path to executable
  - `WindowTitle` - Active window title
  - `DocumentPath` - Extracted file path
  - `ProcessId` - Windows process ID
  - `IdleTimeMs` - User idle time
- **Dependencies**: System.Text.Json

#### `IEventCollector.cs`
- **Purpose**: Interface for platform-specific collectors
- **Methods**:
  - `CaptureCurrentActivity()` - Captures active window state
- **Implementations**:
  - Windows: `Win32EventCollector`
  - Mac: (Future) `MacOSEventCollector`
  - Linux: (Future) `X11EventCollector`

#### `EventBatcher.cs`
- **Purpose**: Batches events for efficient I/O
- **Configuration**:
  - Batch size: 50 events (configurable)
  - Flush interval: 5 minutes (configurable)
- **Thread-safe**: Uses locking for concurrent access
- **Methods**:
  - `AddEvent()` - Adds event and checks if flush needed
  - `FlushEvents()` - Returns and clears batch
  - `ShouldFlush()` - Checks flush conditions

#### `JsonLogWriter.cs`
- **Purpose**: Writes events to rolling JSON log files
- **Format**: JSON Lines (.jsonl) - one event per line
- **File Pattern**: `activity-YYYY-MM-DD.jsonl`
- **Location**: `%PROGRAMDATA%\SidianAgent\logs`
- **Future**: Will be replaced with HTTP client for cloud sync
- **Thread-safe**: Uses file locking

#### `MachineInfo.cs`
- **Purpose**: Generates stable machine identifiers
- **Sources**:
  - CPU ID (via WMI)
  - Motherboard serial (via WMI)
  - MAC address (via NetworkInterface)
- **Fallback**: Machine name if WMI fails
- **Output**: SHA256 hash of combined identifiers
- **Cached**: Results are cached for performance

---

### Windows Layer (`/src/Windows`)

Windows-specific implementations using Win32 APIs.

#### `Win32Interop.cs`
- **Purpose**: P/Invoke declarations for Win32 APIs
- **APIs Used**:
  - `GetForegroundWindow()` - Gets active window handle
  - `GetWindowText()` - Extracts window title
  - `GetWindowThreadProcessId()` - Gets process ID
  - `OpenProcess()` - Opens process handle
  - `QueryFullProcessImageName()` - Gets executable path
  - `GetLastInputInfo()` - Calculates idle time
  - `CloseHandle()` - Releases handles
- **Helper Methods**:
  - `GetWindowTitle()` - Safe window title extraction
  - `GetWindowProcessId()` - Safe PID extraction
  - `GetProcessImagePath()` - Full process path
  - `GetIdleTime()` - Idle time in milliseconds

#### `Win32EventCollector.cs`
- **Purpose**: Captures Windows activity events
- **Implements**: `IEventCollector`
- **Features**:
  - Window title capture
  - Process information extraction
  - Document path extraction (intelligent parsing)
  - Application-specific parsers:
    - Microsoft Office (Word, Excel, PowerPoint)
    - Visual Studio / VS Code
    - Notepad / Notepad++
    - Adobe Acrobat / Reader
    - Revit (placeholder for future plugin)
- **Error Handling**: Never crashes - swallows errors and logs
- **Regex Patterns**: Multiple patterns for file path extraction

#### `ActivityCollectorService.cs`
- **Purpose**: Background Windows Service implementation
- **Extends**: `BackgroundService` (Microsoft.Extensions.Hosting)
- **Capture Interval**: 10 seconds (via `PeriodicTimer`)
- **Lifecycle**:
  1. `ExecuteAsync()` - Main service loop
  2. `CaptureAndProcessAsync()` - Capture single event
  3. `FlushEventsAsync()` - Write batch to storage
  4. `FlushRemainingEventsAsync()` - Cleanup on shutdown
- **Resilient**: Handles errors without crashing service

---

### Entry Point (`/src`)

#### `Program.cs`
- **Purpose**: Service configuration and startup
- **Framework**: Microsoft.Extensions.Hosting
- **Service Configuration**:
  - Runs as Windows Service (UseWindowsService)
  - Service name: "SidianActivityAgent"
  - Auto-start on boot
- **Logging**:
  - Console (for development)
  - Windows Event Log (for production)
  - Source: "SidianActivityAgent"
- **Dependency Injection**:
  - `IEventCollector` → `Win32EventCollector`
  - `EventBatcher` → Singleton with config
  - `JsonLogWriter` → Singleton with log path
  - `ActivityCollectorService` → Hosted service

#### `SidianAgent.csproj`
- **Target**: .NET 8 (net8.0-windows)
- **Output**: Executable (OutputType: Exe)
- **Runtime**: Windows x64
- **Publishing**: Self-contained, single file
- **NuGet Packages**:
  - `Microsoft.Extensions.Hosting` (8.0.0)
  - `Microsoft.Extensions.Hosting.WindowsServices` (8.0.0)
  - `System.Text.Json` (8.0.0)
  - `System.Management` (8.0.0) - for WMI

---

## Scripts (`/scripts`)

### `install-service.ps1`
- **Purpose**: Automated service installation
- **Requirements**: Administrator privileges
- **Features**:
  - Checks for existing service
  - Validates executable path
  - Creates Windows Service
  - Starts service
  - Verifies installation
  - Provides troubleshooting guidance
- **Usage**: `.\install-service.ps1 [-ExePath path]`

### `uninstall-service.ps1`
- **Purpose**: Service removal
- **Features**:
  - Stops running service
  - Removes service
  - Optionally deletes logs
- **Usage**: `.\uninstall-service.ps1 [-RemoveLogs]`

### `build-and-publish.ps1`
- **Purpose**: Build automation
- **Steps**:
  1. Verifies .NET SDK
  2. Restores NuGet packages
  3. Builds project
  4. Publishes single-file executable
- **Output**: `publish\SidianAgent.exe`
- **Usage**: `.\build-and-publish.ps1 [-Configuration Release|Debug]`

---

## Data Flow

```
User Activity (Windows)
        ↓
[Win32 APIs] ← GetForegroundWindow, GetWindowText, etc.
        ↓
[Win32EventCollector] ← Captures & parses window info
        ↓
[ActivityEvent] ← Structured data model
        ↓
[EventBatcher] ← Accumulates events
        ↓
[JsonLogWriter] ← Writes to disk
        ↓
[JSON Log File] ← %ProgramData%\SidianAgent\logs\activity-YYYY-MM-DD.jsonl
        ↓
[Future: HTTP Client] ← TODO: Upload to cloud API
```

---

## Extension Points

### Adding Platform Support (macOS Example)

1. Create `/src/Mac` directory
2. Implement `IMacEventCollector : IEventCollector`
3. Use Accessibility APIs (CGWindowListCopyWindowInfo)
4. Update `Program.cs` to detect platform:

```csharp
#if WINDOWS
services.AddSingleton<IEventCollector, Win32EventCollector>();
#elif MACOS
services.AddSingleton<IEventCollector, MacOSEventCollector>();
#endif
```

### Adding Application Plugins (Revit Example)

1. Create `/src/Plugins/Revit`
2. Implement Revit API event handlers
3. Publish events to shared event bus
4. Register plugin in `Program.cs`

```csharp
services.AddSingleton<IPluginCollector, RevitPluginCollector>();
```

### Switching to Cloud Sync

1. Add `HttpClient` to `JsonLogWriter.cs`
2. Replace file write with HTTP POST:

```csharp
await _httpClient.PostAsJsonAsync("https://api.sidian.com/events", events);
```

3. Add retry logic, offline queuing, compression

---

## Configuration

Currently hardcoded in code. Future: Use `appsettings.json`

**Current Defaults:**
- Capture interval: 10 seconds
- Batch size: 50 events
- Flush interval: 5 minutes
- Log directory: `%PROGRAMDATA%\SidianAgent\logs`

**To Change:**
Edit values in:
- `ActivityCollectorService.cs` - capture interval
- `Program.cs` - batch size, flush interval, log path

---

## Testing Strategy

### Unit Tests (Future)
- `EventBatcher` - thread safety, flush logic
- `MachineInfo` - ID generation
- Document path extraction logic

### Integration Tests
- Run in console mode
- Verify events are captured
- Check log file format

### Production Testing
- Install as service
- Verify auto-start after reboot
- Monitor for crashes (Event Log)
- Check CPU/memory usage

---

## Performance Characteristics

- **CPU**: < 0.1% average
- **Memory**: ~30-50 MB (mostly .NET runtime)
- **Disk I/O**: Minimal (batched writes every 5 min)
- **Network**: None (currently local-only)

---

## Security Considerations

- Requires `QueryLimitedInformation` process access
- Does NOT capture keystrokes, mouse input, or screen content
- Machine IDs are one-way hashed (irreversible)
- Logs stored locally with standard NTFS permissions
- Service runs as LOCAL SERVICE account

---

## Future Enhancements

### Short Term
- [ ] Configuration file support
- [ ] Structured logging with Serilog
- [ ] Performance counters
- [ ] Health check endpoint

### Medium Term
- [ ] Cloud sync with retry/offline queue
- [ ] Screenshot capture on demand
- [ ] Application-specific plugins
- [ ] Web dashboard

### Long Term
- [ ] macOS support
- [ ] Linux support
- [ ] Cross-platform .NET MAUI admin UI
- [ ] Machine learning activity classification

---

## Dependencies

### NuGet Packages
- `Microsoft.Extensions.Hosting` - Service hosting framework
- `Microsoft.Extensions.Hosting.WindowsServices` - Windows Service integration
- `System.Text.Json` - JSON serialization
- `System.Management` - WMI access for machine ID

### .NET APIs
- `System.Diagnostics` - Process information
- `System.Net.NetworkInformation` - MAC address
- `System.Security.Cryptography` - SHA256 hashing
- `System.Runtime.InteropServices` - P/Invoke

### Win32 APIs
- `user32.dll` - Window and input APIs
- `kernel32.dll` - Process and system APIs

---

## Build Outputs

### Debug Build
- Path: `src/bin/Debug/net8.0-windows/`
- Size: ~200 KB + runtime dependencies
- Symbols: Included (.pdb files)

### Release Build
- Path: `src/bin/Release/net8.0-windows/`
- Size: ~200 KB + runtime dependencies
- Optimized: Yes
- Symbols: Optional

### Published (Self-Contained)
- Path: `publish/SidianAgent.exe`
- Size: ~70-80 MB (includes .NET runtime)
- Single file: Yes
- Dependencies: None (fully self-contained)

---

## Version History

**v1.0.0** (Current)
- Initial Windows implementation
- Win32 event collection
- JSON log file storage
- Windows Service support
- Document path extraction
- Idle time tracking

---

## License & Credits

© 2025 Sidian. All rights reserved.

Built with:
- .NET 8
- Microsoft.Extensions.Hosting
- Windows Win32 APIs



