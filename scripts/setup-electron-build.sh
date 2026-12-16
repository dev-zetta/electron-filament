#!/bin/bash
# Setup Electron Build Environment with Filament Integration (non-destructive)

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FILAMENT_DIR="$ROOT_DIR/filament"
DEPOT_TOOLS="$ROOT_DIR/depot_tools"
CHROMIUM_DIR="$ROOT_DIR/electron-chromium"

if [[ ! -d "$DEPOT_TOOLS" ]]; then
  echo "Error: depot_tools not found at $DEPOT_TOOLS" >&2
  exit 1
fi

export PATH="$DEPOT_TOOLS:$PATH"
mkdir -p "$CHROMIUM_DIR"
cd "$CHROMIUM_DIR"

if [[ ! -f ".gclient" ]]; then
  gclient config --name "src/electron" --unmanaged https://github.com/electron/electron
fi

if [[ ! -d "src/electron" ]]; then
  echo "WARNING: Initial gclient sync downloads ~40-100GB of Chromium sources."
  read -r -p "Continue? (y/n) " reply
  [[ "$reply" =~ ^[Yy]$ ]] || exit 1
  gclient sync --with_branch_heads --with_tags
elif [[ "${1:-}" == "--sync" ]]; then
  if [[ -d "src/.git/info" ]] && ! grep -qxF "/electron" "src/.git/info/exclude" 2>/dev/null; then
    echo "/electron" >> "src/.git/info/exclude"
  fi
  echo "Syncing Chromium and Electron dependencies via gclient sync..."
  gclient sync --with_branch_heads --with_tags -f -D
elif [[ "${1:-}" == "--hooks" ]]; then
  echo "Running gclient hooks..."
  gclient runhooks
else
  echo "✓ electron-chromium/src/electron already exists; pass --sync to update dependencies."
fi

cat > env.sh <<EOF
export FILAMENT_DIR="$FILAMENT_DIR"
export CHROMIUM_BUILDTOOLS_PATH="$CHROMIUM_DIR/src/buildtools"
export PATH="$DEPOT_TOOLS:$CHROMIUM_DIR/src/buildtools/linux64:\$PATH"
EOF

if [[ ! -f "src/out/Release/build.ninja" ]]; then
  source ./env.sh
  (cd src && gn gen out/Release --args='import("//electron/build/args/release.gn") symbol_level=0')
fi

echo "✅ Environment ready. Run ./scripts/continue-electron-build.sh to build incrementally."
