#!/bin/bash
# Build Filament using Chromium's bundled Clang + libc++ ABI

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
exec "$ROOT_DIR/filament/build-for-electron.sh" "$@"
