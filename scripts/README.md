# Build & Utility Scripts

Helper scripts for patching, building, verifying, and running **Electron 46 + Google Filament `v1.81.2`**.

- [Back to Root README](../README.md)
- [Documentation Index](../docs/README.md)
- [Test Suites](../tests/README.md)
- [Samples & Tutorials](../samples/README.md)

---

## Core Build & Patch Workflow

| Script | Purpose |
| :--- | :--- |
| [apply-patches.sh](apply-patches.sh) | Applies [`../patches/filament-v1.81.2-electron.patch`](../patches/filament-v1.81.2-electron.patch) and [`../patches/electron-46-filament.patch`](../patches/electron-46-filament.patch) via `git am --3way` onto fresh upstream checkouts |
| [setup-electron-build.sh](setup-electron-build.sh) | Configures `gclient` for Chromium + Electron `46-x-y` and generates `out/Testing/build.ninja` |
| [build-filament.sh](build-filament.sh) | Compiles Filament `v1.81.2` static archives and `matc` (`MATERIAL_VERSION = 81`) against Chromium's `clang++` and `libc++` (`std::__Cr`) |
| [continue-electron-build.sh](continue-electron-build.sh) | Runs incremental Electron compilation & linking using Chromium's pinned Ninja `1.12.1` |
| [execute-build.sh](execute-build.sh) | End-to-end incremental Filament + Electron build followed by automated smoke testing |
| [package-release.sh](package-release.sh) | Packages release tarballs (patches, `.filamat` v81 materials, Filament SDK, stripped Electron runtime) + `SHA256SUMS.txt`, with optional `--upload <tag>` via `gh release` |
| [run-example.sh](run-example.sh) | Launches tests (`test`, `visual`, `material`), tutorials (`1`–`8`), or sample scripts (`pbr`, `scene`, `cube`, `triangle`) |

---

## Diagnostics & Maintenance

| Script | Purpose |
| :--- | :--- |
| [check-prerequisites.sh](check-prerequisites.sh) | Verifies CMake, Ninja, Node.js, Python 3, Chromium `clang++`, and available disk space |
| [check-environment.sh](check-environment.sh) | Prints OS, toolchain versions, and git branch/commit status of `filament/` and `electron-chromium/src/electron/` |
| [check-filament-deps.sh](check-filament-deps.sh) | Checks Fedora/Linux development headers required for native OpenGL/X11 builds |
| [monitor-build.sh](monitor-build.sh) | Displays compiled object count and installed `libfilament.a` status |
| [retry-electron-sync.sh](retry-electron-sync.sh) | Resumes an interrupted `gclient sync` after upstream rate limiting |
| [start-electron-build.sh](start-electron-build.sh) | Alias wrapper invoking `continue-electron-build.sh` |
