# Quick Start Guide - Sidian Activity Agent

Get the agent running in under 5 minutes.

## For Development / Testing

### 1. Build and Run

```powershell
# Open PowerShell in the project root
cd src

# Run directly (console mode - easy to debug)
dotnet run

# Press Ctrl+C to stop
```

### 2. View Live Activity

After running for 30 seconds, open another PowerShell window:

```powershell
# View captured events
Get-Content "$env:ProgramData\SidianAgent\logs\activity-*.jsonl" -Tail 5

# Watch in real-time
Get-Content "$env:ProgramData\SidianAgent\logs\activity-*.jsonl" -Wait
```

---

## For Production Deployment

### 1. Build

```powershell
cd scripts
.\build-and-publish.ps1
```

Output will be in: `publish\SidianAgent.exe`

### 2. Install as Windows Service

Run PowerShell **as Administrator**:

```powershell
cd publish
..\scripts\install-service.ps1
```

### 3. Verify

```powershell
# Check service status
Get-Service SidianActivityAgent

# View logs
Get-Content "$env:ProgramData\SidianAgent\logs\activity-*.jsonl" -Tail 10
```

---

## Sample Event Output

```json
{
  "timestamp": "2025-11-24T15:30:45.123Z",
  "machineId": "a3f5e8d9c2b1a0f6e4d3c2b1a0f9e8d7...",
  "sessionUser": "james.hinsperger",
  "application": "WINWORD.EXE",
  "processPath": "C:\\Program Files\\Microsoft Office\\root\\Office16\\WINWORD.EXE",
  "windowTitle": "ProjectProposal.docx - Word",
  "documentPath": "ProjectProposal.docx",
  "processId": 12345,
  "idleTimeMs": 500
}
```

---

## Common Commands

### Service Management

```powershell
# Start
Start-Service SidianActivityAgent

# Stop
Stop-Service SidianActivityAgent

# Restart
Restart-Service SidianActivityAgent

# Status
Get-Service SidianActivityAgent

# Uninstall
.\scripts\uninstall-service.ps1
```

### View Logs

```powershell
# Last 10 events
Get-Content "$env:ProgramData\SidianAgent\logs\activity-*.jsonl" -Tail 10

# Live tail
Get-Content "$env:ProgramData\SidianAgent\logs\activity-*.jsonl" -Wait

# Count events today
(Get-Content "$env:ProgramData\SidianAgent\logs\activity-$(Get-Date -Format yyyy-MM-dd).jsonl").Count

# Search for specific app
Get-Content "$env:ProgramData\SidianAgent\logs\activity-*.jsonl" | Select-String "EXCEL.EXE"
```

### Debugging

```powershell
# View Windows Event Log
Get-EventLog -LogName Application -Source SidianActivityAgent -Newest 10

# Check if log directory exists
Test-Path "$env:ProgramData\SidianAgent\logs"

# Check service binary path
sc.exe qc SidianActivityAgent
```

---

## Troubleshooting

**Service won't start?**
```powershell
# Run in console mode to see errors
cd publish
.\SidianAgent.exe
```

**No events being logged?**
```powershell
# Check permissions
icacls "$env:ProgramData\SidianAgent\logs"

# Manually create directory
New-Item -ItemType Directory -Force -Path "$env:ProgramData\SidianAgent\logs"
```

**High CPU usage?**
- Default capture interval is 10 seconds
- Edit `src/Windows/ActivityCollectorService.cs` and change `_captureInterval`
- Rebuild and reinstall

---

## What Gets Captured?

✅ **YES:**
- Active window title
- Process/application name
- Full executable path
- Document file paths (when available)
- Process ID
- User idle time
- Timestamp
- Machine ID
- Windows username

❌ **NO:**
- Keyboard input
- Mouse movements/clicks
- Screen content
- Passwords
- Clipboard data
- Network traffic
- Browser history

---

## Next Steps

1. ✅ Verify the agent is capturing events
2. 📊 Analyze the JSON logs
3. 🔌 Prepare for cloud integration (see TODO markers in code)
4. 🎯 Add application-specific plugins (Revit, ETABS, Excel)
5. 🍎 Build macOS version

---

## Support

- Full docs: `README.md`
- Installation: `INSTALLATION.md`
- Sample event: `sample-event.json`
- Scripts: `scripts/` folder



