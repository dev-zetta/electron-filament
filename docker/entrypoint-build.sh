#!/usr/bin/env bash
# Container entrypoint for full Chromium 160 + Electron 46 + Filament v1.81.2 builds.
# Expects /workspace to be a mounted host volume with >= 150 GB free space.

set -euo pipefail

REPO_SRC="/opt/electron-filament"
WORKSPACE_DIR="${WORKSPACE_DIR:-/workspace}"
RELEASE_TAG="${RELEASE_TAG:-v0.1.0}"
FILAMENT_TAG="${FILAMENT_TAG:-v1.81.2}"
ELECTRON_COMMIT="${ELECTRON_COMMIT:-ab2ad866c642cba0a78c90501210211b8b59da95}"

mkdir -p "$WORKSPACE_DIR"
cd "$WORKSPACE_DIR"

# Sync scripts, patches, materials, and tests into workspace root without touching build trees
rsync -a --checksum \
  --exclude='/electron-chromium' \
  --exclude='/filament' \
  --exclude='/depot_tools' \
  --exclude='/dist' \
  "$REPO_SRC/" "$WORKSPACE_DIR/"

git config --global user.name "Electron Filament Builder"
git config --global user.email "builder@electron-filament.local"

# 1. Bootstrap depot_tools if not already present on the volume
if [[ ! -d "$WORKSPACE_DIR/depot_tools" ]]; then
  echo "==> Cloning Chromium depot_tools..."
  git clone --depth 1 https://chromium.googlesource.com/chromium/tools/depot_tools.git "$WORKSPACE_DIR/depot_tools"
fi
export PATH="$WORKSPACE_DIR/depot_tools:$PATH"

# 2. Bootstrap Filament v1.81.2 if not already present on the volume
if [[ ! -d "$WORKSPACE_DIR/filament/.git" ]]; then
  echo "==> Cloning Google Filament ${FILAMENT_TAG}..."
  git clone --branch "${FILAMENT_TAG}" --depth 1 https://github.com/google/filament.git "$WORKSPACE_DIR/filament"
  git -C "$WORKSPACE_DIR/filament" checkout -b "electron-${FILAMENT_TAG}"
  git -C "$WORKSPACE_DIR/filament" am "$WORKSPACE_DIR/patches/filament-v1.81.2-electron.patch"
fi

# 3. Bootstrap Chromium + Electron 46-x-y if not already present on the volume
mkdir -p "$WORKSPACE_DIR/electron-chromium"
if [[ ! -f "$WORKSPACE_DIR/electron-chromium/.gclient" ]]; then
  cat > "$WORKSPACE_DIR/electron-chromium/.gclient" <<'EOF'
solutions = [
  {
    "name": "src/electron",
    "url": "https://github.com/electron/electron",
    "deps_file": "DEPS",
    "managed": False,
    "custom_deps": {},
    "custom_vars": {},
  },
]
EOF
fi

if [[ ! -d "$WORKSPACE_DIR/electron-chromium/src/electron/.git" ]]; then
  echo "==> Fetching Electron (${ELECTRON_COMMIT}) and syncing Chromium dependencies..."
  mkdir -p "$WORKSPACE_DIR/electron-chromium/src/electron"
  git init "$WORKSPACE_DIR/electron-chromium/src/electron"
  git -C "$WORKSPACE_DIR/electron-chromium/src/electron" remote add origin https://github.com/electron/electron.git
  git -C "$WORKSPACE_DIR/electron-chromium/src/electron" fetch --depth 1 origin "${ELECTRON_COMMIT}"
  git -C "$WORKSPACE_DIR/electron-chromium/src/electron" checkout -b filament-integration FETCH_HEAD
  git -C "$WORKSPACE_DIR/electron-chromium/src/electron" am "$WORKSPACE_DIR/patches/electron-46-filament.patch"
  (cd "$WORKSPACE_DIR/electron-chromium" && gclient sync --with_branch_heads --with_tags -f)
  if [[ -d "$WORKSPACE_DIR/electron-chromium/src/.git/info" ]]; then
    grep -qxF "/electron" "$WORKSPACE_DIR/electron-chromium/src/.git/info/exclude" 2>/dev/null || \
      echo "/electron" >> "$WORKSPACE_DIR/electron-chromium/src/.git/info/exclude"
  fi
fi

# 4. Build Filament (Chromium std::__Cr ABI) + Official Release Electron
echo "==> Building Filament + Official Release Electron (ThinLTO + PGO, dcheck_always_on=false)..."
BUILD_CONFIG=Release "$WORKSPACE_DIR/scripts/execute-build.sh"

# 5. Build distributable Electron zip archive & package release bundle
CHROMIUM_NINJA="$WORKSPACE_DIR/electron-chromium/src/third_party/ninja/ninja"
OUT_DIR="$WORKSPACE_DIR/electron-chromium/src/out/Release"
if [[ -x "$CHROMIUM_NINJA" ]]; then
  echo "==> Building electron:electron_dist_zip..."
  FILAMENT_DIR="$WORKSPACE_DIR/filament" "$CHROMIUM_NINJA" -C "$OUT_DIR" electron:electron_dist_zip
fi

# 6. Run smoke & material verification under headless Xvfb + Mesa software GL
echo "==> Running headless Xvfb test verification..."
xvfb-run -a "$OUT_DIR/electron" --no-sandbox --ozone-platform=x11 "$WORKSPACE_DIR/tests/test-filament-basic.js"
xvfb-run -a "$OUT_DIR/electron" --no-sandbox --ozone-platform=x11 "$WORKSPACE_DIR/tests/test-material-load.js"

# 7. Package release archives + SHA256SUMS.txt into /workspace/dist
RELEASE_TAG="$RELEASE_TAG" "$WORKSPACE_DIR/scripts/package-release.sh"
echo "✅ Release artifacts ready in $WORKSPACE_DIR/dist"
