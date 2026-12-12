# Compiler Issue Fix

**Problem**: Filament CMake rejects GNU compiler
**Solution**: Use Clang (recommended) or enable GCC experimental support

---

## Quick Fix (Recommended)

### Install Clang
```bash
sudo dnf install clang
```

### Build with Clang
```bash
cd filament
./build-for-electron-clang.sh
```

---

## Alternative: Use GCC (Experimental)

Filament has experimental GCC support. The build script has been updated to enable it.

### Build with GCC
```bash
cd filament
./build-for-electron.sh
```

**Note**: GCC support is experimental and may have issues. Clang is recommended.

---

## Smart Build Script (Automatic)

Use the smart build script that detects the best compiler:

```bash
./build-filament.sh
```

This script will:
1. Check for Clang (preferred)
2. Fall back to GCC if Clang not found
3. Offer to install Clang if only GCC is available

---

## Why Clang?

Filament officially supports and recommends Clang because:
- Better C++ standards compliance
- More consistent behavior across platforms
- Better optimization for graphics code
- Official testing is done with Clang

GCC support is experimental and may have:
- Compilation warnings
- Potential runtime issues
- Less optimized code

---

## Installation Commands

### Fedora/RHEL
```bash
sudo dnf install clang
```

### Ubuntu/Debian
```bash
sudo apt-get install clang
```

### Verify Installation
```bash
clang --version
clang++ --version
```

---

## Updated Build Process

### Option 1: Clang (Recommended)
```bash
# Install Clang
sudo dnf install clang

# Build Filament
cd filament
./build-for-electron-clang.sh

# Continue with Electron
cd ../electron
export FILAMENT_DIR=$(pwd)/../filament
e sync && e build
```

### Option 2: GCC (Experimental)
```bash
# Build Filament with GCC
cd filament
./build-for-electron.sh

# Continue with Electron
cd ../electron
export FILAMENT_DIR=$(pwd)/../filament
e sync && e build
```

### Option 3: Smart Script (Automatic)
```bash
# Automatically detects and uses best compiler
./build-filament.sh

# Continue with Electron
cd electron
export FILAMENT_DIR=$(pwd)/../filament
e sync && e build
```

---

## What Changed

### Updated `filament/build-for-electron.sh`
Added flag to enable GCC experimental support:
```cmake
-DFILAMENT_ENABLE_EXPERIMENTAL_GCC_SUPPORT=ON
```

### Created `filament/build-for-electron-clang.sh`
New script that explicitly uses Clang:
```cmake
-DCMAKE_C_COMPILER=clang
-DCMAKE_CXX_COMPILER=clang++
```

### Created `build-filament.sh`
Smart script that:
- Detects available compilers
- Recommends best option
- Offers to install Clang
- Falls back to GCC if needed

---

## Troubleshooting

### Clang Installation Fails
```bash
# Check available packages
dnf search clang

# Install specific version
sudo dnf install clang-17
```

### GCC Build Fails
```bash
# Update GCC
sudo dnf upgrade gcc gcc-c++

# Check GCC version (need 9.0+)
gcc --version
```

### CMake Still Fails
```bash
# Clean build directory
cd filament
rm -rf out/electron-release

# Try again
./build-for-electron-clang.sh
```

---

## Recommendation

**Use Clang for best results:**

```bash
# 1. Install Clang
sudo dnf install clang

# 2. Verify installation
clang --version

# 3. Build Filament
cd filament
./build-for-electron-clang.sh

# 4. Continue with integration
cd ../electron
export FILAMENT_DIR=$(pwd)/../filament
e sync && e build
```

---

**Created**: April 16, 2026
**Status**: Fixed - Ready to build with Clang or GCC
