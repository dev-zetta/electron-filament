#!/usr/bin/env bash
# Package release artifacts (patches, materials, Filament SDK, and Electron runtime if built)
# and generate SHA256SUMS.txt. Optionally upload to a GitHub Release via --upload <tag>.
#
# Usage:
#   RELEASE_TAG=v0.1.0 ./scripts/package-release.sh [--upload v0.1.0]

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST_DIR="${DIST_DIR:-$ROOT_DIR/dist}"
UPLOAD_TAG=""

if [[ "${1:-}" == "--upload" ]]; then
  UPLOAD_TAG="${2:?--upload requires a release tag (e.g. v0.1.0)}"
fi

RELEASE_TAG="${UPLOAD_TAG:-${RELEASE_TAG:-v0.2.0}}"
rm -rf "$DIST_DIR"
mkdir -p "$DIST_DIR"

echo "==> Packaging release artifacts for ${RELEASE_TAG} into ${DIST_DIR}..."

# 1. Source bindings & patches bundle
tar -C "$ROOT_DIR" -czf "$DIST_DIR/electron-filament-patches-${RELEASE_TAG}.tar.gz" \
  patches bindings scripts/apply-patches.sh LICENSE README.md

# 2. Precompiled MATERIAL_VERSION 81 .filamat material bundle
tar -C "$ROOT_DIR" -czf "$DIST_DIR/filament-materials-v81-${RELEASE_TAG}.tar.gz" \
  materials samples/filament-studio/materials

# 3. Chromium-ABI Filament v1.81.2 static SDK (if built locally in ./filament/install)
if [[ -d "$ROOT_DIR/filament/install/lib" ]]; then
  echo "==> Packaging Chromium-ABI (std::__Cr) Filament v1.81.2 SDK..."
  tar -C "$ROOT_DIR/filament" -I 'zstd -19 -T0' \
    -cf "$DIST_DIR/filament-v1.81.2-chromium-abi-sdk-linux-x64.tar.zst" install
fi

# 4. Prebuilt Electron 46 + Filament Linux x64 binary distribution (official Release by default)
BUILD_CONFIG="${BUILD_CONFIG:-Release}"
OUT_DIR="${OUT_DIR:-$ROOT_DIR/electron-chromium/src/out/$BUILD_CONFIG}"
if [[ "$BUILD_CONFIG" != "Release" && "${ALLOW_TESTING_RELEASE:-0}" != "1" ]]; then
  echo "Error: Refusing to package non-Release build ($OUT_DIR) with dcheck_always_on." >&2
  echo "Build out/Release first (import(\"//electron/build/args/release.gn\")) or set ALLOW_TESTING_RELEASE=1." >&2
  exit 1
fi
if [[ -f "$OUT_DIR/dist.zip" ]]; then
  echo "==> Copying Electron dist.zip..."
  cp -f "$OUT_DIR/dist.zip" "$DIST_DIR/electron-filament-${RELEASE_TAG}-linux-x64.zip"
elif [[ -x "$OUT_DIR/electron" ]]; then
  echo "==> Packaging stripped Electron + Filament (${BUILD_CONFIG}) runtime bundle..."
  STAGE_DIR="$(mktemp -d)"
  trap 'rm -rf "$STAGE_DIR"' EXIT
  BUNDLE_ROOT="$STAGE_DIR/electron-filament-${RELEASE_TAG}-linux-x64"
  mkdir -p "$BUNDLE_ROOT/locales"

  # Strip any remaining symbols into the staging copy only (never mutating $OUT_DIR/electron)
  objcopy --strip-unneeded "$OUT_DIR/electron" "$BUNDLE_ROOT/electron"
  chmod +x "$BUNDLE_ROOT/electron"

  for asset in \
    chrome_100_percent.pak \
    chrome_200_percent.pak \
    chrome_crashpad_handler \
    chrome-sandbox \
    icudtl.dat \
    libEGL.so \
    libGLESv2.so \
    libffmpeg.so \
    libvk_swiftshader.so \
    libvulkan.so.1 \
    resources.pak \
    snapshot_blob.bin \
    v8_context_snapshot.bin \
    vk_swiftshader_icd.json \
    version \
    LICENSE \
    LICENSES.chromium.html; do
    if [[ -e "$OUT_DIR/$asset" ]]; then
      cp -a "$OUT_DIR/$asset" "$BUNDLE_ROOT/"
    fi
  done

  if [[ -d "$OUT_DIR/locales" ]]; then
    cp -a "$OUT_DIR/locales/en-US.pak" "$BUNDLE_ROOT/locales/" 2>/dev/null || \
      cp -a "$OUT_DIR/locales/." "$BUNDLE_ROOT/locales/"
  fi
  if [[ -d "$OUT_DIR/resources" ]]; then
    cp -a "$OUT_DIR/resources" "$BUNDLE_ROOT/"
  fi

  tar -C "$STAGE_DIR" -I 'zstd -19 -T0' \
    -cf "$DIST_DIR/electron-filament-${RELEASE_TAG}-linux-x64.tar.zst" \
    "$(basename "$BUNDLE_ROOT")"
  rm -rf "$STAGE_DIR"
  trap - EXIT
fi

# 5. Generate SHA-256 checksums
(
  cd "$DIST_DIR"
  shopt -s nullglob
  rm -f SHA256SUMS.txt
  files=(*.tar.* *.zip)
  if (( ${#files[@]} > 0 )); then
    sha256sum "${files[@]}" > SHA256SUMS.txt
  fi
)

echo "==> Built artifacts:"
ls -lh "$DIST_DIR"
cat "$DIST_DIR/SHA256SUMS.txt"

if [[ -n "$UPLOAD_TAG" ]]; then
  echo "==> Uploading artifacts to GitHub Release ${UPLOAD_TAG}..."
  if ! gh release view "$UPLOAD_TAG" &>/dev/null; then
    gh release create "$UPLOAD_TAG" "$DIST_DIR"/* \
      --title "Electron 46 + Filament v1.81.2 (${UPLOAD_TAG})" \
      --generate-notes
  else
    EXISTING_SUMS="$(mktemp)"
    if gh release download "$UPLOAD_TAG" -p SHA256SUMS.txt -O "$EXISTING_SUMS" --clobber &>/dev/null; then
      while read -r sum fname; do
        [[ -z "${fname:-}" ]] && continue
        if [[ ! -f "$DIST_DIR/$fname" ]]; then
          echo "$sum  $fname" >> "$DIST_DIR/SHA256SUMS.txt"
        fi
      done < "$EXISTING_SUMS"
      sort -k2 -u "$DIST_DIR/SHA256SUMS.txt" -o "$DIST_DIR/SHA256SUMS.txt"
    fi
    rm -f "$EXISTING_SUMS"
    gh release upload "$UPLOAD_TAG" "$DIST_DIR"/* --clobber
  fi
  echo "✅ Uploaded release assets to ${UPLOAD_TAG}"
fi
