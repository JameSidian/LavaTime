#!/bin/bash

# Build script for macOS
# Builds the Sidian Activity Agent for macOS

set -e  # Exit on error

echo ""
echo "====================================="
echo "  Sidian Activity Agent - macOS     "
echo "  Build Script                      "
echo "====================================="
echo ""

# Navigate to src directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC_DIR="$SCRIPT_DIR/../src"
PUBLISH_DIR="$SCRIPT_DIR/../publish-mac"

cd "$SRC_DIR"

echo "[1/4] Verifying .NET SDK..."
if ! command -v dotnet &> /dev/null; then
    echo "ERROR: .NET SDK not found"
    echo "Install from: https://dotnet.microsoft.com/download/dotnet/8.0"
    exit 1
fi

DOTNET_VERSION=$(dotnet --version)
echo "      .NET SDK version: $DOTNET_VERSION"

if [[ ! "$DOTNET_VERSION" =~ ^8\. ]]; then
    echo "WARNING: .NET 8 SDK not found. Current version: $DOTNET_VERSION"
    echo "         Download from: https://dotnet.microsoft.com/download/dotnet/8.0"
    read -p "Continue anyway? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

echo ""
echo "[2/4] Restoring NuGet packages..."
dotnet restore
echo "      Packages restored ✓"

echo ""
echo "[3/4] Building project (Release)..."
dotnet build -c Release --no-restore
echo "      Build succeeded ✓"

echo ""
echo "[4/4] Publishing self-contained executable..."
dotnet publish -c Release -r osx-arm64 --self-contained true /p:PublishSingleFile=true -o "$PUBLISH_DIR"
echo "      Publish succeeded ✓"

echo ""
echo "====================================="
echo "  Build Complete!                   "
echo "====================================="
echo ""
echo "Output: $PUBLISH_DIR/SidianAgent"
echo ""
echo "Next Steps:"
echo "  1. Test: $PUBLISH_DIR/SidianAgent"
echo "  2. Install: sudo ./scripts/install-mac.sh"
echo ""



