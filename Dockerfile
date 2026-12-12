# syntax=docker/dockerfile:1.7
# Multi-stage Docker build for Electron 46 + Google Filament v1.81.2
#
# Targets:
#   1. patch-verifier   — Fast (<60s) upstream patch & bindings mirror drift verification
#   2. filament-sdk     — Standalone Filament v1.81.2 static SDK + matc v81 + .filamat compiler
#   3. electron-builder — Full Chromium 160 + Electron 46 + Filament v1.81.2 Linux x64 release builder

ARG UBUNTU_VERSION=24.04
ARG FILAMENT_TAG=v1.81.2
ARG ELECTRON_BRANCH=46-x-y
ARG ELECTRON_COMMIT=ab2ad866c642cba0a78c90501210211b8b59da95

# ── Stage 1: Base Toolchain (Filament + Chromium/Electron Linux x64 deps) ─────
FROM ubuntu:${UBUNTU_VERSION} AS base-toolchain

ENV DEBIAN_FRONTEND=noninteractive \
    LANG=C.UTF-8 \
    LC_ALL=C.UTF-8

RUN apt-get update && apt-get install -y --no-install-recommends \
      binutils \
      build-essential \
      ca-certificates \
      clang \
      cmake \
      curl \
      diffutils \
      file \
      git \
      gnupg \
      libasound2-dev \
      libatk-bridge2.0-dev \
      libatk1.0-dev \
      libc++-dev \
      libc++abi-dev \
      libcups2-dev \
      libdbus-1-dev \
      libdrm-dev \
      libegl-dev \
      libgbm-dev \
      libgl-dev \
      libglu1-mesa-dev \
      libgtk-3-dev \
      libnspr4-dev \
      libnss3-dev \
      libpango1.0-dev \
      libvulkan-dev \
      libx11-dev \
      libxcb1-dev \
      libxcomposite-dev \
      libxdamage-dev \
      libxext-dev \
      libxfixes-dev \
      libxi-dev \
      libxkbcommon-dev \
      libxrandr-dev \
      libxtst-dev \
      libxxf86vm-dev \
      lld \
      lsb-release \
      mesa-utils \
      ninja-build \
      pkg-config \
      python3 \
      rsync \
      tar \
      unzip \
      xvfb \
      xz-utils \
      zip \
      zstd \
    && curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
    && apt-get install -y --no-install-recommends nodejs \
    && rm -rf /var/lib/apt/lists/*

# ── Stage 2: Upstream Patch & Bindings Mirror Verifier ───────────────────────
FROM base-toolchain AS patch-verifier

ARG FILAMENT_TAG
ARG ELECTRON_BRANCH
ARG ELECTRON_COMMIT

WORKDIR /repo
COPY . /repo

RUN git config --global user.name "Electron Filament Builder" \
 && git config --global user.email "builder@electron-filament.local" \
 && mkdir -p /verify \
 && echo "==> Verifying Filament ${FILAMENT_TAG} patch series..." \
 && git clone --branch "${FILAMENT_TAG}" --depth 1 https://github.com/google/filament.git /verify/filament \
 && git -C /verify/filament am /repo/patches/filament-v1.81.2-electron.patch \
 && diff -u /verify/filament/build-for-electron.sh /repo/bindings/filament/build-for-electron.sh \
 && echo "==> Verifying Electron ${ELECTRON_BRANCH} (${ELECTRON_COMMIT}) patch series..." \
 && git init /verify/electron \
 && git -C /verify/electron remote add origin https://github.com/electron/electron.git \
 && git -C /verify/electron fetch --depth 1 origin "${ELECTRON_COMMIT}" \
 && git -C /verify/electron checkout -b filament-integration FETCH_HEAD \
 && git -C /verify/electron am /repo/patches/electron-46-filament.patch \
 && diff -ru /verify/electron/shell/common/api/filament /repo/bindings/electron/shell/common/api/filament \
 && diff -ru /verify/electron/third_party/filament /repo/bindings/electron/third_party/filament \
 && for f in /repo/bindings/electron/lib/browser/api/filament*; do \
      diff -u "/verify/electron/lib/browser/api/$(basename "$f")" "$f"; \
    done \
 && echo "✅ Upstream patches and bindings/ mirror verified with zero drift!"

# ── Stage 3: Standalone Filament v1.81.2 SDK + matc v81 + .filamat Builder ───
FROM patch-verifier AS filament-sdk

ARG FILAMENT_TAG

RUN echo "==> Compiling Google Filament ${FILAMENT_TAG} static SDK and matc (MATERIAL_VERSION 81)..." \
 && cmake -S /verify/filament -B /verify/filament/out/release -G Ninja \
      -DCMAKE_BUILD_TYPE=Release \
      -DCMAKE_C_COMPILER=clang \
      -DCMAKE_CXX_COMPILER=clang++ \
      -DCMAKE_CXX_FLAGS="-stdlib=libc++" \
      -DCMAKE_EXE_LINKER_FLAGS="-stdlib=libc++ -fuse-ld=lld -lc++abi" \
      -DCMAKE_SHARED_LINKER_FLAGS="-stdlib=libc++ -fuse-ld=lld -lc++abi" \
      -DCMAKE_POSITION_INDEPENDENT_CODE=ON \
      -DUSE_STATIC_LIBCXX=OFF \
      -DFILAMENT_SUPPORTS_OPENGL=ON \
      -DFILAMENT_SUPPORTS_VULKAN=ON \
      -DFILAMENT_SUPPORTS_METAL=OFF \
      -DFILAMENT_BUILD_FILAMAT=ON \
      -DFILAMENT_SKIP_SAMPLES=ON \
      -DFILAMENT_SKIP_SDL2=ON \
      -DFILAMENT_ENABLE_LTO=OFF \
 && cmake --build /verify/filament/out/release --target \
      filament backend utils filabridge filaflat shaders bluegl bluevk smol-v matc cmgen \
 && INSTALL_DIR=/opt/filament-sdk \
 && mkdir -p "$INSTALL_DIR/lib/x86_64" "$INSTALL_DIR/include" "$INSTALL_DIR/bin" "$INSTALL_DIR/share/filament" \
 && cp /verify/filament/out/release/tools/matc/matc "$INSTALL_DIR/bin/matc" \
 && cp /verify/filament/out/release/tools/cmgen/cmgen "$INSTALL_DIR/bin/cmgen" \
 && cp /verify/filament/out/release/filament/generated/material/defaultMaterial.filamat \
       "$INSTALL_DIR/share/filament/defaultMaterial.filamat" \
 && for lib in \
      filament/libfilament.a \
      filament/backend/libbackend.a \
      libs/filabridge/libfilabridge.a \
      libs/filaflat/libfilaflat.a \
      libs/bluegl/libbluegl.a \
      libs/bluevk/libbluevk.a \
      libs/utils/libutils.a \
      shaders/libshaders.a \
      third_party/smol-v/tnt/libsmol-v.a; do \
      cp "/verify/filament/out/release/$lib" "$INSTALL_DIR/lib/x86_64/"; \
    done \
 && for hdir in \
      filament/include \
      filament/backend/include \
      libs/bluegl/include \
      libs/filabridge/include \
      libs/filaflat/include \
      libs/math/include \
      libs/utils/include; do \
      rsync -a "/verify/filament/$hdir/" "$INSTALL_DIR/include/"; \
    done \
 && echo "==> Verifying .mat -> .filamat (v81) shader compilation with built matc..." \
 && mkdir -p /artifacts/materials/sdl \
 && "$INSTALL_DIR/bin/matc" -p desktop -a opengl -a vulkan -O \
      -o /artifacts/materials/lit_opaque.filamat /repo/materials/lit_opaque.mat \
 && "$INSTALL_DIR/bin/matc" -p desktop -a opengl -a vulkan -O \
      -o /artifacts/materials/unlit_color.filamat /repo/materials/unlit_color.mat \
 && cp /repo/materials/sdl/*.filamat /artifacts/materials/sdl/ \
 && cp /repo/materials/*.mat /artifacts/materials/ \
 && tar -C /opt -I 'zstd -19 -T0' -cf "/artifacts/filament-${FILAMENT_TAG}-linux-x64-sdk.tar.zst" filament-sdk \
 && tar -C /artifacts -czf /artifacts/filament-materials-v81.tar.gz materials \
 && rm -rf /verify/filament/out \
 && ls -lh /artifacts

# ── Stage 4: Full Chromium 160 + Electron 46 + Filament Release Builder ──────
FROM base-toolchain AS electron-builder

WORKDIR /opt/electron-filament
COPY . /opt/electron-filament
RUN chmod +x /opt/electron-filament/docker/entrypoint-build.sh \
             /opt/electron-filament/scripts/*.sh

# Mount a 150+ GB host volume at /workspace so Chromium sources & Ninja caches
# persist across incremental builds without bloating Docker overlay layers.
VOLUME ["/workspace"]
WORKDIR /workspace

ENTRYPOINT ["/opt/electron-filament/docker/entrypoint-build.sh"]
