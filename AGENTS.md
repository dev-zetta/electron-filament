# AI Agent Instructions — Filament + Electron Integration

## Project Overview

This repository integrates **Google's Filament rendering engine (`v1.81.2`)** into **Electron (`46-x-y`, Chromium `160`, Node `v26`, V8 `16.0`)** via native C++20 `gin_helper` bindings.

### Essential Reading Order

1. **[README.md](README.md)** — Overview, architecture, and quick start
2. **[docs/README.md](docs/README.md)** — Full documentation index
3. **[docs/FILAMENT_ELECTRON_INTEGRATION_PLAN.md](docs/FILAMENT_ELECTRON_INTEGRATION_PLAN.md)** — Master 7-phase integration plan
4. **[docs/FILAMENT_API_DOCUMENTATION.md](docs/FILAMENT_API_DOCUMENTATION.md)** — JavaScript/TypeScript API specification
5. **[docs/PROJECT_AUDIT.md](docs/PROJECT_AUDIT.md)** — Codebase audit & architecture verification

---

## Directory Structure

```
electron_filament/
├── bindings/                        # Browsable mirror of C++20 wrappers, GN configs & TS API
│   ├── electron/
│   │   ├── lib/browser/api/         # filament*.ts & filament.d.ts
│   │   ├── shell/common/api/filament/# 14 C++20 wrapper classes + BUILD.gn
│   │   └── third_party/filament/    # GN static library target
│   └── filament/
│       └── build-for-electron.sh    # Chromium-ABI (std::__Cr) Filament build script
├── patches/                         # Reproducible git-am patches for Electron 46 & Filament v1.81.2
├── materials/                       # Precompiled MATERIAL_VERSION 81 .filamat packages & .mat sources
├── scripts/                         # Build, patch, verification & runner scripts (see scripts/README.md)
├── tests/                           # Visual GPU & unit regression suites (see tests/README.md)
├── samples/                         # Interactive 3D demos, tutorials/ (01-08) & sdl/ ports (see samples/README.md)
├── docs/                            # Guides, API docs, images/ & archive/ (see docs/README.md)
├── electron-chromium/src/           # Local Chromium + Electron build tree (gitignored)
└── filament/                        # Local Filament v1.81.2 checkout & install/ (gitignored)
```

---

## SSD Wear & Storage Protection Rules (MANDATORY)

1. **Build and test strictly in-place**: Never duplicate or copy the project tree, `electron-chromium/`, or `filament/` to test changes. Edit directly inside `electron-chromium/src/electron/` and `filament/`, then sync updated source mirrors to `bindings/` and `patches/`.
2. **Pin Chromium's Ninja 1.12.1 for `out/Testing`**: Always use `electron-chromium/src/third_party/ninja/ninja` (via [`./scripts/continue-electron-build.sh`](scripts/continue-electron-build.sh) or [`./scripts/execute-build.sh`](scripts/execute-build.sh)) for `out/Testing`. Never invoke `/usr/bin/ninja` (Ninja `1.13+`) on `out/Testing` — Ninja 1.13 upgrades `.ninja_log` from v6 to v7 and truncates the build log, forcing a 45,000-target Chromium rebuild.
3. **Preserve mtimes on unchanged artifacts**: Use `cmake -E copy_if_different` and `rsync -a --checksum` when staging headers/archives into `filament/install/` or syncing `bindings/` so unchanged artifacts do not trigger unnecessary relinks.
4. **Never run `git gc` or `git repack` on `electron-chromium/src/.git`**: Rewriting the 78 GB Chromium packfiles causes massive NVMe write amplification for virtually zero space gain.
5. **Estimate peak writes before major upstream syncs**: Upgrading Electron across Chromium major versions requires `gclient sync` + a full Chromium rebuild (~25–35 GB of SSD writes). Confirm with the user before triggering cross-major Chromium syncs.

---

## Incremental Build & Verification Commands

```bash
# 1. Check prerequisites
./scripts/check-prerequisites.sh

# 2. Build Filament incrementally (Chromium clang++ & std::__Cr libc++)
./scripts/build-filament.sh

# 3. Build Electron incrementally (pinned Ninja 1.12.1)
./scripts/continue-electron-build.sh

# 4. Run unit, material, and GPU visual test suites
./scripts/run-example.sh test
./scripts/run-example.sh material
./scripts/run-example.sh visual
```
