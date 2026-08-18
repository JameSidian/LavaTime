# macOS Quick Start Guide

Get the Sidian Activity Agent running on your Mac in under 5 minutes!

---

## Prerequisites

1. **macOS 11 (Big Sur) or later**
2. **.NET 8 SDK** - Install with:
   ```bash
   # Using Homebrew
   brew install dotnet-sdk
   
   # Or download from:
   # https://dotnet.microsoft.com/download/dotnet/8.0
   ```

3. **Verify installation:**
   ```bash
   dotnet --version
   # Should show 8.x.x
   ```

---

## Quick Install (3 Steps)

### Step 1: Build

```bash
cd scripts
./build-mac.sh
```

Expected output:
```
=====================================
  Sidian Activity Agent - macOS
  Build Script
=====================================

[1/4] Verifying .NET SDK...
[2/4] Restoring NuGet packages...
[3/4] Building project (Release)...
[4/4] Publishing self-contained executable...

Build Complete!
Output: publish-mac/SidianAgent
```

### Step 2: Install

```bash
sudo ./install-mac.sh
```

This will:
- Copy the agent to `/usr/local/bin/`
- Install a launchd service
- Start the agent automatically

### Step 3: Verify

```bash
# Check if running
launchctl list | grep sidian

# View logs (wait 30 seconds first)
cat ~/Library/Logs/SidianAgent/activity-*.jsonl | tail -5
```

**Done!** The agent is now tracking your activity. 🎉

---

## Log File Location

**On macOS, logs are stored at:**
```
~/Library/Logs/SidianAgent/activity-YYYY-MM-DD.jsonl
```

For example:
```
~/Library/Logs/SidianAgent/activity-2025-11-24.jsonl
```

---

## Sample Event

```json
{
  "timestamp": "2025-11-24T15:30:45.123Z",
  "machineId": "a3f5e8d9c2b1a0f6e4d3c2b1a0f9e8d7...",
  "sessionUser": "jameshinsperger",
  "application": "Visual Studio Code",
  "processPath": "/Applications/Visual Studio Code.app",
  "windowTitle": "SidianAgent.csproj - Visual Studio Code",
  "documentPath": "SidianAgent.csproj",
  "processId": 12345,
  "idleTimeMs": 500
}
```

---

## Common Commands

### View Logs

```bash
# Last 10 events
cat ~/Library/Logs/SidianAgent/activity-*.jsonl | tail -10

# Live tail
tail -f ~/Library/Logs/SidianAgent/activity-*.jsonl

# Count today's events
wc -l ~/Library/Logs/SidianAgent/activity-$(date +%Y-%m-%d).jsonl

# Search for specific app
grep "Visual Studio Code" ~/Library/Logs/SidianAgent/activity-*.jsonl
```

### Service Management

```bash
# Check status
launchctl list | grep sidian

# Stop service
launchctl unload ~/Library/LaunchAgents/com.sidian.agent.plist

# Start service
launchctl load ~/Library/LaunchAgents/com.sidian.agent.plist

# View service logs
tail -f /var/log/sidian-agent.log
tail -f /var/log/sidian-agent-error.log
```

### Uninstall

```bash
sudo ./scripts/uninstall-mac.sh
```

---

## Development Mode (Console)

To run without installing as a service:

```bash
cd src

# Run directly
dotnet run

# Or run the built executable
./bin/Release/net8.0/SidianAgent
```

Press `Ctrl+C` to stop.

---

## Accessibility Permissions

**Important:** macOS requires accessibility permissions for window tracking.

### If the agent can't capture window titles:

1. Open **System Settings** (or System Preferences)
2. Go to **Privacy & Security** → **Accessibility**
3. Click the lock to make changes
4. Add `SidianAgent` to the allowed apps list
5. Restart the service:
   ```bash
   launchctl unload ~/Library/LaunchAgents/com.sidian.agent.plist
   launchctl load ~/Library/LaunchAgents/com.sidian.agent.plist
   ```

---

## Troubleshooting

### Service Not Running

```bash
# Check launchctl status
launchctl list | grep sidian

# View error logs
tail -20 /var/log/sidian-agent-error.log

# Try running directly to see errors
/usr/local/bin/SidianAgent
```

### No Events Being Logged

```bash
# Check if log directory exists
ls -la ~/Library/Logs/SidianAgent/

# Manually create if needed
mkdir -p ~/Library/Logs/SidianAgent

# Check permissions
ls -ld ~/Library/Logs/SidianAgent
```

### Permission Denied Errors

Grant accessibility permissions (see section above).

---

## What Gets Captured on Mac

✅ **YES:**
- Active application name
- Window title
- Application bundle path
- Document file paths (when available)
- Process ID
- User idle time
- Timestamp
- Machine ID (from hardware UUID)
- macOS username

❌ **NO:**
- Keyboard input
- Mouse movements
- Screen content
- Passwords
- Clipboard data

---

## Architecture Differences: Mac vs Windows

| Feature | Windows | macOS |
|---------|---------|-------|
| Service Type | Windows Service | launchd daemon |
| APIs Used | Win32 (user32.dll) | NSWorkspace, CGWindowList |
| Log Location | `%PROGRAMDATA%` | `~/Library/Logs` |
| Machine ID | WMI + MAC | Hardware UUID + Serial |
| Auto-start | sc.exe | launchd plist |

**Core Logic:** Shared across both platforms (`/src/Core`)

---

## Performance

Expected resource usage on macOS:

- **CPU**: < 0.1% average
- **Memory**: ~30-50 MB
- **Disk I/O**: Minimal (batched writes)
- **Network**: None (local-only)

---

## Next Steps

1. ✅ Verify the agent is capturing your Mac activity
2. 📊 Analyze the JSON logs
3. 🔧 Customize for your specific apps if needed
4. 🌐 Prepare for cloud integration
5. 🪟 Deploy the Windows version on Windows machines

---

## Support

- Full docs: `README.md`
- Cross-platform guide: `START_HERE.md`
- Sample event: `sample-event.json`

For macOS-specific issues, check:
- `/var/log/sidian-agent-error.log`
- Console.app → search for "SidianAgent"



