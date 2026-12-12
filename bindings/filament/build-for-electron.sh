#!/bin/bash
# Build Filament with the same Clang, sysroot, and libc++ ABI as Chromium.
# SSD-friendly: skips re-running CMake configure unless needed and only updates
# installed headers/archives whose contents actually changed.

set -euo pipefail

FILAMENT_ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
WORKSPACE_ROOT=$(cd "$FILAMENT_ROOT/.." && pwd)
CHROMIUM_SRC=${CHROMIUM_SRC:-"$WORKSPACE_ROOT/electron-chromium/src"}
CHROMIUM_OUT=${CHROMIUM_OUT:-"$CHROMIUM_SRC/out/Testing"}
BUILD_DIR=${FILAMENT_BUILD_DIR:-"$FILAMENT_ROOT/out/electron-chromium-release"}
INSTALL_DIR=${FILAMENT_INSTALL_DIR:-"$FILAMENT_ROOT/install"}

CLANG_ROOT="$CHROMIUM_SRC/third_party/llvm-build/Release+Asserts"
CLANG="$CLANG_ROOT/bin/clang"
CLANGXX="$CLANG_ROOT/bin/clang++"
LIBCXX_HEADERS="$CHROMIUM_SRC/third_party/libc++/src/include"
LIBCXXABI_HEADERS="$CHROMIUM_SRC/third_party/libc++abi/src/include"
LIBCXX_CONFIG="$CHROMIUM_SRC/buildtools/third_party/libc++"
if [[ -d "$CHROMIUM_OUT/clang_x64_with_system_allocator" ]]; then
  LIBCXX="$CHROMIUM_OUT/clang_x64_with_system_allocator/obj/buildtools/third_party/libc++/libc++.a"
  LIBCXXABI="$CHROMIUM_OUT/clang_x64_with_system_allocator/obj/buildtools/third_party/libc++abi/libc++abi.a"
else
  LIBCXX="$CHROMIUM_OUT/obj/buildtools/third_party/libc++/libc++.a"
  LIBCXXABI="$CHROMIUM_OUT/obj/buildtools/third_party/libc++abi/libc++abi.a"
fi
SYSROOT="$CHROMIUM_SRC/build/linux/debian_bullseye_amd64-sysroot"

required_paths=(
  "$CLANG"
  "$CLANGXX"
  "$LIBCXX_HEADERS"
  "$LIBCXXABI_HEADERS"
  "$LIBCXX_CONFIG/__config_site"
  "$LIBCXX"
  "$LIBCXXABI"
  "$SYSROOT"
)

for required_path in "${required_paths[@]}"; do
  if [[ ! -e "$required_path" ]]; then
    echo "Missing Chromium toolchain component: $required_path" >&2
    echo "Ensure electron-chromium/src/out/Testing libc++ is built first:" >&2
    echo "  ninja -C \"$CHROMIUM_OUT\" buildtools/third_party/libc++ buildtools/third_party/libc++abi" >&2
    exit 1
  fi
done

target_flags="--target=x86_64-unknown-linux-gnu --sysroot=$SYSROOT"
libcxx_flags="-nostdinc++ -I$LIBCXX_CONFIG -isystem $LIBCXX_HEADERS -isystem $LIBCXXABI_HEADERS"
chromium_defines="-D_LIBCPP_HARDENING_MODE=_LIBCPP_HARDENING_MODE_EXTENSIVE -D_LIBCPP_DISABLE_VISIBILITY_ANNOTATIONS -D_LIBCXXABI_DISABLE_VISIBILITY_ANNOTATIONS"
cxx_flags="$target_flags $libcxx_flags $chromium_defines"
linker_flags="$target_flags -nostdlib++ -fuse-ld=$CLANG_ROOT/bin/ld.lld $LIBCXX $LIBCXXABI -ldl -lpthread"

# Only re-run CMake configure if build.ninja doesn't exist or FORCE_CMAKE=1
if [[ ! -f "$BUILD_DIR/build.ninja" || "${FORCE_CMAKE:-0}" == "1" ]]; then
  echo "Configuring Filament with Chromium's libc++ ABI..."
  cmake -S "$FILAMENT_ROOT" -B "$BUILD_DIR" -G Ninja \
    -DCMAKE_BUILD_TYPE=Release \
    -DCMAKE_C_COMPILER="$CLANG" \
    -DCMAKE_CXX_COMPILER="$CLANGXX" \
    -DCMAKE_C_FLAGS="$target_flags" \
    -DCMAKE_CXX_FLAGS="$cxx_flags" \
    -DCMAKE_EXE_LINKER_FLAGS="$linker_flags" \
    -DCMAKE_SHARED_LINKER_FLAGS="$linker_flags" \
    -DCMAKE_POSITION_INDEPENDENT_CODE=ON \
    -DUSE_STATIC_LIBCXX=OFF \
    -DFILAMENT_SUPPORTS_OPENGL=ON \
    -DFILAMENT_SUPPORTS_VULKAN=ON \
    -DFILAMENT_SUPPORTS_METAL=OFF \
    -DFILAMENT_BUILD_FILAMAT=ON \
    -DFILAMENT_SKIP_SAMPLES=ON \
    -DFILAMENT_SKIP_SDL2=ON \
    -DFILAMENT_ENABLE_LTO=OFF
else
  echo "Using existing CMake configuration in $BUILD_DIR (set FORCE_CMAKE=1 to reconfigure)."
fi

echo "Building Filament libraries and material compiler..."
cmake --build "$BUILD_DIR" --target \
  filament backend utils filabridge filaflat shaders bluegl bluevk smol-v matc cmgen

library_dir="$INSTALL_DIR/lib/x86_64"
mkdir -p "$library_dir" "$INSTALL_DIR/include" "$INSTALL_DIR/bin" "$INSTALL_DIR/share/filament"

# Install matching material tools and default compiled material (v75)
for tool_bin in tools/matc/matc tools/cmgen/cmgen; do
  if [[ -f "$BUILD_DIR/$tool_bin" ]]; then
    cmake -E copy_if_different "$BUILD_DIR/$tool_bin" "$INSTALL_DIR/bin/$(basename "$tool_bin")"
    chmod +x "$INSTALL_DIR/bin/$(basename "$tool_bin")"
  fi
done
if [[ -f "$BUILD_DIR/filament/generated/material/defaultMaterial.filamat" ]]; then
  cmake -E copy_if_different \
    "$BUILD_DIR/filament/generated/material/defaultMaterial.filamat" \
    "$INSTALL_DIR/share/filament/defaultMaterial.filamat"
fi

libraries=(
  filament/libfilament.a
  filament/backend/libbackend.a
  libs/filabridge/libfilabridge.a
  libs/filaflat/libfilaflat.a
  libs/bluegl/libbluegl.a
  libs/bluevk/libbluevk.a
  libs/utils/libutils.a
  shaders/libshaders.a
  third_party/smol-v/tnt/libsmol-v.a
)

# Copy only changed archives to preserve mtimes and minimize SSD writes / relinks
for library in "${libraries[@]}"; do
  cmake -E copy_if_different "$BUILD_DIR/$library" "$library_dir/$(basename "$library")"
done

header_dirs=(
  filament/include
  filament/backend/include
  libs/bluegl/include
  libs/filabridge/include
  libs/filaflat/include
  libs/math/include
  libs/utils/include
)

if command -v rsync &>/dev/null; then
  for header_dir in "${header_dirs[@]}"; do
    rsync -a --checksum "$FILAMENT_ROOT/$header_dir/" "$INSTALL_DIR/include/"
  done
else
  for header_dir in "${header_dirs[@]}"; do
    cp -au "$FILAMENT_ROOT/$header_dir/." "$INSTALL_DIR/include/"
  done
fi

if nm -C "$library_dir/libutils.a" | awk '/std::__1/ { found = 1 } END { exit !found }'; then
  echo "Filament was built with the system libc++ ABI instead of Chromium's ABI." >&2
  exit 1
fi

if ! nm -C "$library_dir/libutils.a" | awk '/std::__Cr/ { found = 1 } END { exit !found }'; then
  echo "Could not verify Chromium libc++ symbols in libutils.a." >&2
  exit 1
fi

echo "Filament libraries installed to $INSTALL_DIR with Chromium libc++ ABI."
