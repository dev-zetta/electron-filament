#!/bin/bash
# Execute Complete Incremental Build & Smoke Test (In-Place, SSD-Safe)

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CHROMIUM_SRC="$ROOT_DIR/electron-chromium/src"
BUILD_CONFIG="${BUILD_CONFIG:-Release}"
OUT_DIR="$CHROMIUM_SRC/out/$BUILD_CONFIG"

export FILAMENT_DIR="$ROOT_DIR/filament"
export CHROMIUM_OUT="$OUT_DIR"
export CHROMIUM_BUILDTOOLS_PATH="$CHROMIUM_SRC/buildtools"
CHROMIUM_NINJA="$CHROMIUM_SRC/third_party/ninja"
export PATH="$CHROMIUM_NINJA:$CHROMIUM_BUILDTOOLS_PATH/linux64:$ROOT_DIR/depot_tools:$PATH"

NINJA_BIN="$CHROMIUM_NINJA/ninja"
if [[ ! -x "$NINJA_BIN" ]]; then
  NINJA_BIN="ninja"
fi

for tool in cmake "$NINJA_BIN" node python3; do
  if ! command -v "$tool" &>/dev/null; then
    echo "Missing required prerequisite: $tool" >&2
    exit 1
  fi
done

if [[ ! -f "$OUT_DIR/build.ninja" ]]; then
  echo "Generating GN build files in $OUT_DIR ($BUILD_CONFIG)..."
  if [[ "$BUILD_CONFIG" == "Release" ]]; then
    (cd "$CHROMIUM_SRC" && gn gen "out/$BUILD_CONFIG" --args='import("//electron/build/args/release.gn") symbol_level=0')
  else
    (cd "$CHROMIUM_SRC" && gn gen "out/$BUILD_CONFIG" --args='import("//electron/build/args/testing.gn")')
  fi
fi

# Ensure Chromium's bundled libc++ archives exist before building Filament
if [[ -d "$OUT_DIR/clang_x64_with_system_allocator" ]]; then
  if [[ ! -f "$OUT_DIR/clang_x64_with_system_allocator/obj/buildtools/third_party/libc++/libc++.a" ]]; then
    echo "Building Chromium system-allocator libc++ for Filament host tools..."
    "$NINJA_BIN" -C "$OUT_DIR" \
      clang_x64_with_system_allocator/obj/buildtools/third_party/libc++/libc++.a \
      clang_x64_with_system_allocator/obj/buildtools/third_party/libc++abi/libc++abi.a
  fi
elif [[ ! -f "$OUT_DIR/obj/buildtools/third_party/libc++/libc++.a" ]]; then
  echo "Building Chromium bundled libc++ for ABI compatibility..."
  "$NINJA_BIN" -C "$OUT_DIR" buildtools/third_party/libc++ buildtools/third_party/libc++abi
fi

echo "Building Filament (incremental)..."
"$ROOT_DIR/filament/build-for-electron.sh"

echo "Building Electron (incremental)..."
"$NINJA_BIN" -C "$OUT_DIR" electron

echo "Running smoke test suite..."
if [[ -z "${DISPLAY:-}" ]] && ! compgen -G "/tmp/.X11-unix/X*" >/dev/null && command -v xvfb-run &>/dev/null; then
  xvfb-run -a "$OUT_DIR/electron" --no-sandbox --ozone-platform=x11 "$ROOT_DIR/tests/test-filament-basic.js"
else
  "$OUT_DIR/electron" --no-sandbox --ozone-platform=x11 "$ROOT_DIR/tests/test-filament-basic.js"
fi
echo "✅ Build and smoke tests succeeded!"
