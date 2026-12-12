#!/usr/bin/env bash
# Apply Filament v1.81.2 and Electron 46-x-y integration patches to fresh checkouts.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FILAMENT_REPO="${FILAMENT_DIR:-$ROOT_DIR/filament}"
ELECTRON_REPO="${ELECTRON_DIR:-$ROOT_DIR/electron-chromium/src/electron}"

if [[ -d "$FILAMENT_REPO/.git" ]]; then
  echo "Applying Filament v1.81.2 patch to $FILAMENT_REPO..."
  git -C "$FILAMENT_REPO" am --3way "$ROOT_DIR/patches/filament-v1.81.2-electron.patch"
else
  echo "Skipping Filament patch: $FILAMENT_REPO is not a git checkout (expected tag v1.81.2)."
fi

if [[ -d "$ELECTRON_REPO/.git" ]]; then
  echo "Applying Electron 46-x-y patch to $ELECTRON_REPO..."
  git -C "$ELECTRON_REPO" am --3way "$ROOT_DIR/patches/electron-46-filament.patch"
else
  echo "Skipping Electron patch: $ELECTRON_REPO is not a git checkout (expected branch 46-x-y)."
fi

echo "✅ Patches applied successfully."
