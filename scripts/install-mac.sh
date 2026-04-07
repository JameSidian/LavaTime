#!/bin/bash

# Installation script for macOS
# Installs the Sidian Activity Agent as a launchd daemon

set -e  # Exit on error

echo ""
echo "====================================="
echo "  Sidian Activity Agent Installer  "
echo "  macOS                             "
echo "====================================="
echo ""

# Check if running as root (needed for /usr/local/bin)
if [[ $EUID -ne 0 ]]; then
   echo "ERROR: This script must be run with sudo"
   echo "Usage: sudo ./install-mac.sh"
   exit 1
fi

# Get the actual user (not root)
ACTUAL_USER="${SUDO_USER:-$USER}"
ACTUAL_HOME=$(eval echo ~$ACTUAL_USER)

# Paths
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PUBLISH_DIR="$SCRIPT_DIR/../publish-mac"
AGENT_PATH="/usr/local/bin/SidianAgent"
PLIST_PATH="$ACTUAL_HOME/Library/LaunchAgents/com.sidian.agent.plist"
PLIST_SOURCE="$SCRIPT_DIR/com.sidian.agent.plist"

echo "[1/5] Checking for executable..."
if [[ ! -f "$PUBLISH_DIR/SidianAgent" ]]; then
    echo "ERROR: SidianAgent executable not found at: $PUBLISH_DIR/SidianAgent"
    echo ""
    echo "Please build first:"
    echo "  ./scripts/build-mac.sh"
    exit 1
fi
echo "      Executable found ✓"

echo ""
echo "[2/5] Copying executable to /usr/local/bin..."
cp "$PUBLISH_DIR/SidianAgent" "$AGENT_PATH"
chmod +x "$AGENT_PATH"
echo "      Installed to: $AGENT_PATH ✓"

echo ""
echo "[3/5] Creating LaunchAgent directory..."
mkdir -p "$ACTUAL_HOME/Library/LaunchAgents"
chown "$ACTUAL_USER" "$ACTUAL_HOME/Library/LaunchAgents"
echo "      Directory ready ✓"

echo ""
echo "[4/5] Installing launchd plist..."
# Update plist with actual path
sed "s|/usr/local/bin/SidianAgent|$AGENT_PATH|g" "$PLIST_SOURCE" > "$PLIST_PATH"
chown "$ACTUAL_USER" "$PLIST_PATH"
chmod 644 "$PLIST_PATH"
echo "      Plist installed to: $PLIST_PATH ✓"

echo ""
echo "[5/5] Loading launchd service..."
# Unload if already loaded (ignore errors)
sudo -u "$ACTUAL_USER" launchctl unload "$PLIST_PATH" 2>/dev/null || true

# Load the service
sudo -u "$ACTUAL_USER" launchctl load "$PLIST_PATH"
echo "      Service loaded ✓"

# Wait a moment for the service to start
sleep 2

# Check if running
if sudo -u "$ACTUAL_USER" launchctl list | grep -q "com.sidian.agent"; then
    echo ""
    echo "====================================="
    echo "  Installation Successful!          "
    echo "====================================="
    echo ""
    echo "Service Details:"
    echo "  Label:    com.sidian.agent"
    echo "  Status:   Running"
    echo "  Binary:   $AGENT_PATH"
    echo "  Plist:    $PLIST_PATH"
    echo ""
    echo "Log Location:"
    echo "  ~/Library/Logs/SidianAgent/"
    echo ""
    echo "Next Steps:"
    echo "  1. Wait 30 seconds for events to be captured"
    echo "  2. View logs:"
    echo "     cat ~/Library/Logs/SidianAgent/activity-*.jsonl"
    echo ""
    echo "  3. Check service status:"
    echo "     launchctl list | grep sidian"
    echo ""
    echo "  4. View service logs:"
    echo "     tail -f /var/log/sidian-agent.log"
    echo ""
else
    echo ""
    echo "WARNING: Service may not have started properly"
    echo "Check logs: tail -f /var/log/sidian-agent-error.log"
fi



