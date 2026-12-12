#!/bin/bash
# Environment Check Script for Filament + Electron Integration

echo "=========================================="
echo "Environment Check for Filament + Electron"
echo "=========================================="
echo ""

# Function to check command
check_command() {
    if command -v "$1" &> /dev/null; then
        version=$($1 --version 2>&1 | head -1)
        echo "✓ $1: $version"
        return 0
    else
        echo "✗ $1: NOT FOUND"
        return 1
    fi
}

# Check OS
echo "Operating System:"
if [ -f /etc/os-release ]; then
    . /etc/os-release
    echo "  Name: $NAME"
    echo "  Version: $VERSION"
else
    echo "  $(uname -s) $(uname -r)"
fi
echo ""

# Check required tools
echo "Build Tools:"
check_command cmake
check_command ninja
check_command clang++
check_command git
check_command node
check_command npm
echo ""

# Check Python
echo "Python:"
check_command python3
echo ""

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

# Check directories
echo "Repository Status:"
if [ -d "electron-chromium/src/electron/.git" ]; then
    echo "✓ Electron repository found"
    echo "  Branch: $(git -C electron-chromium/src/electron branch --show-current 2>/dev/null || echo 'unknown')"
    echo "  Commit: $(git -C electron-chromium/src/electron log --oneline -1 2>/dev/null || echo 'unknown')"
else
    echo "✗ Electron repository not found (electron-chromium/src/electron)"
fi

if [ -d "filament/.git" ]; then
    echo "✓ Filament repository found"
    echo "  Branch: $(git -C filament branch --show-current 2>/dev/null || echo 'unknown')"
    echo "  Commit: $(git -C filament log --oneline -1 2>/dev/null || echo 'unknown')"
else
    echo "✗ Filament repository not found"
fi
echo ""

echo "=========================================="
echo "Environment check complete"
echo "=========================================="
