#!/bin/bash

# Uninstallation script for macOS
# Removes the Sidian Activity Agent

set -e  # Exit on error

echo ""
echo "====================================="
echo "  Sidian Activity Agent Uninstaller"
echo "  macOS                             "
echo "====================================="
echo ""

# Check if running as root
if [[ $EUID -ne 0 ]]; then
   echo "ERROR: This script must be run with sudo"
   echo "Usage: sudo ./uninstall-mac.sh"
   exit 1
fi

# Get the actual user (not root)
ACTUAL_USER="${SUDO_USER:-$USER}"
ACTUAL_HOME=$(eval echo ~$ACTUAL_USER)

# Paths
AGENT_PATH="/usr/local/bin/SidianAgent"
PLIST_PATH="$ACTUAL_HOME/Library/LaunchAgents/com.sidian.agent.plist"
LOG_DIR="$ACTUAL_HOME/Library/Logs/SidianAgent"

echo "[1/3] Unloading launchd service..."
if [[ -f "$PLIST_PATH" ]]; then
    sudo -u "$ACTUAL_USER" launchctl unload "$PLIST_PATH" 2>/dev/null || true
    echo "      Service unloaded ✓"
else
    echo "      No plist found, skipping"
fi

echo ""
echo "[2/3] Removing files..."
# Remove executable
if [[ -f "$AGENT_PATH" ]]; then
    rm "$AGENT_PATH"
    echo "      Removed: $AGENT_PATH ✓"
fi

# Remove plist
if [[ -f "$PLIST_PATH" ]]; then
    rm "$PLIST_PATH"
    echo "      Removed: $PLIST_PATH ✓"
fi

# Remove system logs
if [[ -f "/var/log/sidian-agent.log" ]]; then
    rm "/var/log/sidian-agent.log"
fi
if [[ -f "/var/log/sidian-agent-error.log" ]]; then
    rm "/var/log/sidian-agent-error.log"
fi

echo ""
echo "[3/3] Checking log files..."
if [[ -d "$LOG_DIR" ]]; then
    LOG_COUNT=$(find "$LOG_DIR" -name "*.jsonl" 2>/dev/null | wc -l | tr -d ' ')
    if [[ $LOG_COUNT -gt 0 ]]; then
        LOG_SIZE=$(du -sh "$LOG_DIR" 2>/dev/null | cut -f1)
        echo "      Log files preserved:"
        echo "      Location: $LOG_DIR"
        echo "      Files:    $LOG_COUNT"
        echo "      Size:     $LOG_SIZE"
        echo ""
        read -p "      Remove log files? (y/n) " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            rm -rf "$LOG_DIR"
            echo "      Logs removed ✓"
        fi
    else
        echo "      No log files found"
    fi
else
    echo "      No log directory found"
fi

echo ""
echo "====================================="
echo "  Uninstallation Complete           "
echo "====================================="
echo ""



