#!/usr/bin/env bash
# Helper script to run Filament tests, tutorials, and sample applications

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ -z "${ELECTRON_BIN:-}" ]]; then
  if [[ -x "$ROOT_DIR/electron-chromium/src/out/Release/electron" ]]; then
    ELECTRON_BIN="$ROOT_DIR/electron-chromium/src/out/Release/electron"
  else
    ELECTRON_BIN="$ROOT_DIR/electron-chromium/src/out/Testing/electron"
  fi
fi

if [[ ! -x "$ELECTRON_BIN" ]]; then
  echo "Error: Electron binary not found at $ELECTRON_BIN" >&2
  echo "Build first with: ./scripts/continue-electron-build.sh" >&2
  exit 1
fi

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <test | visual | 1..8 | sample-name | path-to-script.js> [args...]"
  echo ""
  echo "Examples:"
  echo "  $0 test"
  echo "  $0 visual --screenshot-dir=./screenshots"
  echo "  $0 1 .. 8"
  echo "  $0 samples/example-filament-pbr.js"
  exit 1
fi

TARGET="$1"
shift

case "$TARGET" in
  test)
    SCRIPT_FILE="$ROOT_DIR/tests/test-filament-basic.js"
    ;;
  visual)
    SCRIPT_FILE="$ROOT_DIR/tests/test-filament-visual.js"
    ;;
  material)
    SCRIPT_FILE="$ROOT_DIR/tests/test-material-load.js"
    ;;
  studio)
    SCRIPT_FILE="$ROOT_DIR/samples/filament-studio/main.js"
    ;;
  [0-9]|[0-9][0-9])
    NUM=$(printf "%02d" "$((10#$TARGET))")
    matches=("$ROOT_DIR/samples/tutorials/${NUM}-"*.js)
    if [[ ! -e "${matches[0]}" ]]; then
      echo "Error: Tutorial $TARGET not found in $ROOT_DIR/samples/tutorials/" >&2
      exit 1
    fi
    SCRIPT_FILE="${matches[0]}"
    ;;
  *)
    if [[ -f "$TARGET" ]]; then
      SCRIPT_FILE="$TARGET"
    elif [[ -f "$ROOT_DIR/$TARGET" ]]; then
      SCRIPT_FILE="$ROOT_DIR/$TARGET"
    elif [[ -f "$ROOT_DIR/samples/$TARGET" ]]; then
      SCRIPT_FILE="$ROOT_DIR/samples/$TARGET"
    elif [[ -f "$ROOT_DIR/samples/example-filament-${TARGET}.js" ]]; then
      SCRIPT_FILE="$ROOT_DIR/samples/example-filament-${TARGET}.js"
    elif [[ -f "$ROOT_DIR/tests/$TARGET" ]]; then
      SCRIPT_FILE="$ROOT_DIR/tests/$TARGET"
    else
      echo "Error: File not found: $TARGET" >&2
      exit 1
    fi
    ;;
esac

echo "Running: $SCRIPT_FILE"
exec "$ELECTRON_BIN" --no-sandbox --ozone-platform=x11 "$SCRIPT_FILE" "$@"
