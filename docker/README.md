# Docker Build & Container Targets

The root [`../Dockerfile`](../Dockerfile) provides three composable BuildKit targets designed to keep Docker contexts small (~3 MB via [`../.dockerignore`](../.dockerignore)) and avoid duplicating 140+ GB Chromium trees inside container overlay layers.

- [Back to Root README](../README.md)
- [Build & Utility Scripts](../scripts/README.md)

---

## Target 1: `patch-verifier` (< 60s, < 500 MB)

Clones upstream `google/filament` (`v1.81.2`) and `electron/electron` (`46-x-y`), applies both patch series in [`../patches/`](../patches/), and verifies zero drift against [`../bindings/`](../bindings/).

```bash
docker build --target patch-verifier -t electron-filament:verify .
```

---

## Target 2: `filament-sdk` (~10–15 min, < 6 GB)

Compiles the patched Google Filament `v1.81.2` C++20 static libraries (`libfilament.a`, `libbackend.a`, `libfilabridge.a`, `libfilaflat.a`, `libutils.a`, `libbluegl.a`, `libbluevk.a`, `libshaders.a`, `libsmol-v.a`), `matc` (`MATERIAL_VERSION = 81`), and `cmgen`, recompiles the `.mat` shaders in [`../materials/`](../materials/), and produces `/artifacts/filament-v1.81.2-linux-x64-sdk.tar.zst`.

```bash
docker build --target filament-sdk -t electron-filament:filament-sdk .

# Extract compiled SDK & materials to ./dist
mkdir -p dist
cid=$(docker create electron-filament:filament-sdk)
docker cp "$cid:/artifacts/." ./dist/
docker rm "$cid"
```

---

## Target 3: `electron-builder` (Full Chromium 160 + Electron 46 + Filament Release)

Full Linux x64 Electron + Filament builder using a persistent host volume mounted at `/workspace` (requires >= 150 GB free disk space on the host volume so incremental Ninja builds run in-place without SSD-heavy copies):

```bash
docker build --target electron-builder -t electron-filament:builder .

# Mount your persistent workspace directory (e.g., $(pwd) if electron-chromium/ already exists)
docker run --rm -it \
  -e RELEASE_TAG=v0.1.0 \
  -v "$(pwd):/workspace" \
  electron-filament:builder
```

Outputs distributable archives and `SHA256SUMS.txt` into `./dist/`.
