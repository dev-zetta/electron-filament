#!/bin/bash
# Start or resume incremental Electron + Filament build

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
exec "$ROOT_DIR/scripts/continue-electron-build.sh" "$@"
