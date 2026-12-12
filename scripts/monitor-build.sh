#!/bin/bash
# Monitor Filament Build Progress

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BUILD_DIR="$ROOT_DIR/filament/out/electron-chromium-release"
LIB_OUT="$ROOT_DIR/filament/install/lib/x86_64/libfilament.a"

echo "Filament Build Status"
echo "====================="
if [[ -f "$LIB_OUT" ]]; then
  echo "✓ Installed: $LIB_OUT ($(du -h "$LIB_OUT" | cut -f1))"
fi
if [[ -d "$BUILD_DIR" ]]; then
  COMPILED=$(find "$BUILD_DIR" -name "*.o" 2>/dev/null | wc -l)
  echo "Compiled objects in $BUILD_DIR: $COMPILED"
else
  echo "Build directory $BUILD_DIR not yet created."
fi
