#!/bin/bash
# Incremental Electron + Filament build (in-place, SSD-safe)

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export FILAMENT_DIR="$ROOT_DIR/filament"
export CHROMIUM_BUILDTOOLS_PATH="$ROOT_DIR/electron-chromium/src/buildtools"
CHROMIUM_NINJA="$ROOT_DIR/electron-chromium/src/third_party/ninja"
export PATH="$CHROMIUM_NINJA:$CHROMIUM_BUILDTOOLS_PATH/linux64:$ROOT_DIR/depot_tools:$PATH"

cd "$ROOT_DIR/electron-chromium/src"

if [[ -n "${BUILD_CONFIG:-}" ]]; then
  OUT_SUBDIR="out/$BUILD_CONFIG"
elif [[ -f "out/Release/build.ninja" ]]; then
  OUT_SUBDIR="out/Release"
else
  OUT_SUBDIR="out/Testing"
fi

NINJA_BIN="$CHROMIUM_NINJA/ninja"
if [[ ! -x "$NINJA_BIN" ]]; then
  NINJA_BIN="ninja"
fi

echo "Running incremental Ninja build in $(pwd)/$OUT_SUBDIR (using $($NINJA_BIN --version))..."
"$NINJA_BIN" -C "$OUT_SUBDIR" electron
echo "✅ Build complete: $(pwd)/$OUT_SUBDIR/electron"
