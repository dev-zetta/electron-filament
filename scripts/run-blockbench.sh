#!/usr/bin/env bash
# Launch the Blockbench (Filament PBR Edition) fork on Electron 46 + Filament v1.81.2

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ -z "${ELECTRON_BIN:-}" ]]; then
  if [[ -x "$ROOT_DIR/electron-chromium/src/out/Release/electron" ]]; then
    ELECTRON_BIN="$ROOT_DIR/electron-chromium/src/out/Release/electron"
  else
    ELECTRON_BIN="$ROOT_DIR/electron-chromium/src/out/Testing/electron"
  fi
fi
BB_DIR="$ROOT_DIR/demos/blockbench"

if [[ ! -x "$ELECTRON_BIN" ]]; then
  echo "Error: Electron binary not found at $ELECTRON_BIN" >&2
  echo "Build first with: ./scripts/continue-electron-build.sh" >&2
  exit 1
fi

if [[ ! -d "$BB_DIR" ]]; then
  echo "Error: Blockbench fork not found at $BB_DIR" >&2
  exit 1
fi

REBUILD=0
ARGS=()
for arg in "$@"; do
  if [[ "$arg" == "--rebuild" ]]; then
    REBUILD=1
  else
    ARGS+=("$arg")
  fi
done

if [[ "$REBUILD" -eq 1 || ! -f "$BB_DIR/dist/bundle.js" ]]; then
  echo "Building Blockbench Electron bundle..."
  (cd "$BB_DIR" && npm run build-electron)
fi

export ELECTRON_FILAMENT_DEV=1
exec "$ELECTRON_BIN" --no-sandbox --ozone-platform=x11 "$BB_DIR" "${ARGS[@]}"
