#!/bin/bash
# Retry Electron/Chromium Sync After Rate Limit

set -e

echo "=============================================="
echo "Retry Electron/Chromium Sync"
echo "=============================================="
echo ""

# Get absolute paths
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"
DEPOT_TOOLS="$ROOT_DIR/depot_tools"

# Add depot_tools to PATH
export PATH="$PATH:$DEPOT_TOOLS"

echo "✓ depot_tools added to PATH"
echo ""

# Check if depot_tools exists
if [ ! -d "$DEPOT_TOOLS" ]; then
    echo "Error: depot_tools not found at $DEPOT_TOOLS"
    exit 1
fi

# Check if electron-chromium directory exists
if [ ! -d "electron-chromium" ]; then
    echo "Error: electron-chromium directory not found"
    echo "Please run setup-electron-build.sh first"
    exit 1
fi

echo "Navigating to electron-chromium..."
cd electron-chromium

echo ""
echo "Retrying gclient sync..."
echo "⚠️  This may take 30-60 minutes depending on what's left to download"
echo ""

# Retry the sync
gclient sync --with_branch_heads --with_tags

echo ""
echo "=============================================="
echo "✅ Sync Complete!"
echo "=============================================="
echo ""
echo "Next steps:"
echo ""
echo "1. Apply integration patches:"
echo "   ./scripts/apply-patches.sh"
echo ""
echo "2. Build Filament and Electron incrementally:"
echo "   ./scripts/execute-build.sh"
echo ""
