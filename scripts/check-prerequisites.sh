#!/bin/bash
# Check build prerequisites for Electron + Filament

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ALL_OK=true

check_cmd() {
  local label="$1"
  local cmd="$2"
  printf "%-18s" "$label:"
  if command -v "$cmd" &>/dev/null; then
    echo "✓ $(command -v "$cmd")"
  else
    echo "✗ Missing ($cmd)"
    ALL_OK=false
  fi
}

check_cmd "CMake" cmake
check_cmd "Ninja" ninja
check_cmd "Node.js" node
check_cmd "Python 3" python3

CLANG_BIN="$ROOT_DIR/electron-chromium/src/third_party/llvm-build/Release+Asserts/bin/clang++"
printf "%-18s" "Chromium Clang++:"
if [[ -x "$CLANG_BIN" ]]; then
  echo "✓ $CLANG_BIN"
else
  echo "⚠ Not synced yet ($CLANG_BIN)"
fi

AVAILABLE_KB=$(df -Pk "$ROOT_DIR" | awk 'NR==2 {print $4}')
AVAILABLE_GB=$((AVAILABLE_KB / 1024 / 1024))
printf "%-18s" "Free Disk Space:"
if (( AVAILABLE_GB >= 10 )); then
  echo "✓ ${AVAILABLE_GB} GB available"
else
  echo "⚠ Only ${AVAILABLE_GB} GB available (recommend >= 10 GB)"
fi

if [[ "$ALL_OK" == "true" ]]; then
  echo ""
  echo "✓ All prerequisites satisfied!"
else
  exit 1
fi
