# 🍎 Running on Your Mac - Quick Guide

Since you have a Mac, here's exactly what to do to get this running!

---

## Step 1: Install .NET 8 SDK

```bash
# Using Homebrew (recommended)
brew install dotnet-sdk

# Verify installation
dotnet --version
# Should show: 8.x.x
```

**Don't have Homebrew?** Download .NET 8 SDK from:  
https://dotnet.microsoft.com/download/dotnet/8.0

---

## Step 2: Build the Agent

```bash
# Navigate to your project
cd "Desktop/Desktop - MacBook Pro (2)/Visual Studio/Agenttracker"

# Build for macOS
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
      .NET SDK version: 8.0.x ✓
[2/4] Restoring NuGet packages...
      Packages restored ✓
[3/4] Building project (Release)...
      Build succeeded ✓
[4/4] Publishing self-contained executable...
      Publish succeeded ✓

Build Complete!
Output: publish-mac/SidianAgent
```

---

## Step 3: Install and Run

```bash
# Install as background service
sudo ./install-mac.sh
```

You'll be prompted for your password (sudo).

Expected output:
```
=====================================
  Sidian Activity Agent Installer
  macOS
=====================================

[1/5] Checking for executable...
      Executable found ✓
[2/5] Copying executable to /usr/local/bin...
      Installed to: /usr/local/bin/SidianAgent ✓
[3/5] Creating LaunchAgent directory...
      Directory ready ✓
[4/5] Installing launchd plist...
      Plist installed ✓
[5/5] Loading launchd service...
      Service loaded ✓

Installation Successful!
```

---

## Step 4: Grant Accessibility Permissions

macOS requires permission to see window titles.

1. The agent will start but may not capture window info initially
2. Open **System Settings** → **Privacy & Security** → **Accessibility**
3. Click the lock icon (bottom left) to make changes
4. Find `SidianAgent` in the list and enable it
5. If not in the list, click `+` and add `/usr/local/bin/SidianAgent`

**Restart the service:**
```bash
launchctl unload ~/Library/LaunchAgents/com.sidian.agent.plist
launchctl load ~/Library/LaunchAgents/com.sidian.agent.plist
```

---

## Step 5: Verify It's Working

Wait about 30 seconds, then:

```bash
# Check if service is running
launchctl list | grep sidian
# Should show: com.sidian.agent

# View captured events
cat ~/Library/Logs/SidianAgent/activity-*.jsonl | tail -5

# Live tail (watch new events appear)
tail -f ~/Library/Logs/SidianAgent/activity-*.jsonl
```

**Example output:**
```json
{"timestamp":"2025-11-24T15:30:45.123Z","machineId":"a3f5e8d9...","sessionUser":"jameshinsperger","application":"Visual Studio Code","processPath":"/Applications/Visual Studio Code.app","windowTitle":"RUN_ON_MAC.md - Visual Studio Code","documentPath":"RUN_ON_MAC.md","processId":12345,"idleTimeMs":500}
```

---

## Where Are the JSON Files?

**On your Mac:**
```
~/Library/Logs/SidianAgent/activity-2025-11-24.jsonl
```

Each day gets a new file. Each line is a JSON event.

**To view:**
```bash
# Open in your default JSON viewer
open ~/Library/Logs/SidianAgent/

# View in terminal
cat ~/Library/Logs/SidianAgent/activity-*.jsonl | jq '.'

# Count events
wc -l ~/Library/Logs/SidianAgent/activity-*.jsonl
```

---

## Common Commands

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

### View Events

```bash
# Last 10 events
cat ~/Library/Logs/SidianAgent/activity-*.jsonl | tail -10

# Search for specific app
grep "Visual Studio Code" ~/Library/Logs/SidianAgent/activity-*.jsonl

# Count events today
wc -l ~/Library/Logs/SidianAgent/activity-$(date +%Y-%m-%d).jsonl

# Pretty print with jq (if installed)
cat ~/Library/Logs/SidianAgent/activity-*.jsonl | tail -1 | jq '.'
```

### Uninstall

```bash
# Remove service and executable
sudo ./scripts/uninstall-mac.sh

# Remove logs too
sudo ./scripts/uninstall-mac.sh
# (will prompt to remove logs)
```

---

## Troubleshooting

### "Permission denied" when running scripts

```bash
# Make scripts executable
chmod +x scripts/*.sh
```

### Service not capturing window titles

Grant Accessibility permissions (see Step 4 above).

### Can't find log files

```bash
# Create directory manually
mkdir -p ~/Library/Logs/SidianAgent

# Check permissions
ls -la ~/Library/Logs/
```

### Service won't start

```bash
# Run directly to see errors
/usr/local/bin/SidianAgent

# Or run from source
cd src
dotnet run

# Check error logs
tail -20 /var/log/sidian-agent-error.log
```

---

## Testing Without Installing

Want to test before installing as a service?

```bash
cd src

# Run in console mode
dotnet run

# Press Ctrl+C to stop

# Check logs
cat ~/Library/Logs/SidianAgent/activity-*.jsonl | tail -5
```

This runs the agent in your terminal so you can see what's happening.

---

## What Gets Captured

✅ **Captured:**
- Active application name (e.g., "Visual Studio Code")
- Window title (e.g., "SidianAgent.csproj - Visual Studio Code")
- Application path (e.g., "/Applications/Visual Studio Code.app")
- Document path when available (e.g., "SidianAgent.csproj")
- Process ID
- Timestamp (UTC)
- User idle time (milliseconds)
- Your Mac username
- Unique machine ID (hashed)

❌ **NOT Captured:**
- Keyboard input
- Mouse movements
- Screen content
- Passwords
- Clipboard

---

## Next Steps

1. ✅ Verify events are being captured on your Mac
2. 📊 Look at the JSON log files
3. 🪟 If you have a Windows machine, build the Windows version too
4. 🌐 Plan cloud integration (see TODO markers in code)
5. 🔧 Customize capture intervals if needed

---

## Architecture

**The same code works on Windows and Mac!**

- **Shared Core** (`/src/Core`): Event models, batching, JSON writing
- **Platform-Specific** (`/src/Mac` or `/src/Windows`): OS-specific APIs
- **Auto-Detection**: `Program.cs` detects your platform and loads the right code

See `CROSS_PLATFORM.md` for details on how this works.

---

## Support Docs

- **This file** - Quick Mac instructions
- `MAC_QUICKSTART.md` - Detailed Mac guide
- `CROSS_PLATFORM.md` - Architecture explanation
- `START_HERE.md` - Overall project overview
- `QUICKSTART.md` - Windows instructions (for when you deploy there)

---

## You're All Set! 🎉

The agent is now:
- ✅ Running in the background on your Mac
- ✅ Capturing activity every 10 seconds
- ✅ Writing to JSON files in `~/Library/Logs/SidianAgent/`
- ✅ Will auto-start when you reboot

**Check your logs:**
```bash
cat ~/Library/Logs/SidianAgent/activity-*.jsonl | tail -10
```

Happy tracking! 🚀



