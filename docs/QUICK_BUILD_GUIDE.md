# Quick Build Guide - Filament + Electron

**Status**: Ready to Build
**Estimated Time**: 2-4 hours
**Prerequisites**: CMake, Ninja, Node.js, Python

---

## Prerequisites Check

```bash
# Check required tools
cmake --version      # Should be 3.19+
ninja --version      # Any recent version
node --version       # Should be 18+
python3 --version    # Should be 3.8+

# If missing on Ubuntu/Debian:
sudo apt-get install cmake ninja-build nodejs python3

# If missing on macOS:
brew install cmake ninja node python3
```

---

## Step 1: Build Filament (30-60 minutes)

```bash
# Navigate to filament directory
cd filament

# Run build script
./build-for-electron.sh

# This will:
# - Configure CMake with Release build
# - Build all Filament libraries
# - Install to filament/install/
# - Take 30-60 minutes depending on CPU
```

### Expected Output
```
==========================================
Building Filament for Electron
==========================================

Configuring CMake...
Building Filament...
[1/500] Building CXX object...
[2/500] Building CXX object...
...
[500/500] Linking CXX static library...

Installing Filament...

==========================================
Build complete!
Libraries installed to: install
==========================================
```

### Verify Build
```bash
# Check libraries exist
ls -lh install/lib/libfilament.a
ls -lh install/lib/libbackend.a
ls -lh install/lib/libutils.a

# Check headers exist
ls install/include/filament/Engine.h

# Check total size (should be ~10-50MB)
du -sh install/lib/
```

---

## Step 2: Set Environment (1 minute)

```bash
# Set FILAMENT_DIR environment variable
export FILAMENT_DIR=$(pwd)/filament

# Make it permanent (optional)
echo "export FILAMENT_DIR=$(pwd)/filament" >> ~/.bashrc

# Verify
echo $FILAMENT_DIR
# Should print: /path/to/your/filament
```

---

## Step 3: Build Electron (1-2 hours)

```bash
# Navigate to electron directory
cd electron

# Sync dependencies (if not already done)
e sync

# Build Electron with Filament
e build

# Or for release build:
# e build -c Release

# This will:
# - Configure GN with Filament
# - Compile Electron with Filament bindings
# - Link Filament libraries
# - Take 1-2 hours for first build
```

### Expected Output
```
Syncing dependencies...
Generating build files...
Building Electron...
[1/5000] CXX obj/electron/shell/common/api/filament/...
[2/5000] CXX obj/electron/shell/common/api/filament/...
...
[5000/5000] LINK ./electron

Build complete!
```

### Verify Build
```bash
# Check Electron binary exists
ls -lh out/Debug/Electron

# Check size (should be ~150-200MB with Filament)
du -sh out/Debug/Electron

# Test it runs
./out/Debug/Electron --version
```

---

## Step 4: Run Tests (5 minutes)

```bash
# From electron directory
./out/Debug/Electron ../test-filament-basic.js

# Or with full path
./out/Debug/Electron /path/to/test-filament-basic.js
```

### Expected Output
```
=== Filament Integration Test ===

Test: Engine creation with default backend...
✓ PASSED

Test: Engine creation with OpenGL backend...
✓ PASSED

Test: Engine creation with feature level...
✓ PASSED

Test: Renderer creation...
✓ PASSED

Test: Scene creation...
✓ PASSED

Test: View creation...
✓ PASSED

Test: Camera creation...
✓ PASSED

Test: View configuration...
✓ PASSED

Test: Camera perspective projection...
✓ PASSED

Test: Camera orthographic projection...
✓ PASSED

Test: Camera exposure settings...
✓ PASSED

Test: Scene entity management...
✓ PASSED

Test: Engine destruction...
✓ PASSED

Test: Multiple engine instances...
✓ PASSED

Test: Complete resource creation chain...
✓ PASSED

=================================
Tests Passed: 15
Tests Failed: 0
=================================

✅ All tests passed!
```

---

## Troubleshooting

### Problem: CMake not found
```bash
# Ubuntu/Debian
sudo apt-get install cmake

# macOS
brew install cmake
```

### Problem: Ninja not found
```bash
# Ubuntu/Debian
sudo apt-get install ninja-build

# macOS
brew install ninja
```

### Problem: Filament build fails
```bash
# Check CMake version (need 3.19+)
cmake --version

# Check available disk space (need ~5GB)
df -h

# Check build log for specific errors
cat filament/out/electron-release/CMakeFiles/CMakeError.log
```

### Problem: FILAMENT_DIR not set
```bash
# Set it manually
export FILAMENT_DIR=/full/path/to/filament

# Or use relative path from electron directory
export FILAMENT_DIR=../filament
```

### Problem: Electron build fails with "filament not found"
```bash
# Verify FILAMENT_DIR is set
echo $FILAMENT_DIR

# Verify install directory exists
ls $FILAMENT_DIR/install/lib/

# Try absolute path
export FILAMENT_DIR=/full/absolute/path/to/filament
```

### Problem: Tests fail with "module not found"
```bash
# Check module registration
grep -r "NODE_LINKED_BINDING_CONTEXT_AWARE" electron/shell/common/api/filament/

# Rebuild Electron
cd electron
e build
```

### Problem: Tests crash
```bash
# Run with debug output
./out/Debug/Electron --enable-logging ../test-filament-basic.js

# Check for missing libraries
ldd ./out/Debug/Electron | grep "not found"
```

---

## Quick Commands Summary

```bash
# 1. Build Filament
cd filament && ./build-for-electron.sh

# 2. Set environment
export FILAMENT_DIR=$(pwd)/filament

# 3. Build Electron
cd electron && e sync && e build

# 4. Run tests
./out/Debug/Electron ../test-filament-basic.js
```

---

## Time Estimates

| Step | Time | Can Skip? |
|------|------|-----------|
| Prerequisites | 5-10 min | If already installed |
| Filament Build | 30-60 min | No |
| Set Environment | 1 min | No |
| Electron Sync | 10-20 min | If already synced |
| Electron Build | 60-120 min | No |
| Run Tests | 5 min | No |
| **Total** | **2-4 hours** | - |

---

## Success Indicators

### Filament Build Success ✅
- [ ] No compilation errors
- [ ] `install/lib/libfilament.a` exists
- [ ] `install/include/filament/Engine.h` exists
- [ ] Total library size ~10-50MB

### Electron Build Success ✅
- [ ] No compilation errors
- [ ] `out/Debug/Electron` exists
- [ ] Binary size ~150-200MB
- [ ] `./out/Debug/Electron --version` works

### Tests Success ✅
- [ ] All 15 tests pass
- [ ] No crashes
- [ ] No memory errors
- [ ] Clean exit

---

## Next Steps After Success

1. **Try the API**
   - Create a simple Electron app
   - Use Filament to render a triangle
   - See `IMPLEMENTATION_ROADMAP.md` for examples

2. **Explore Features**
   - Try different backends (OpenGL, Vulkan)
   - Experiment with camera controls
   - Test buffer uploads

3. **Build JavaScript API**
   - Create TypeScript definitions
   - Add wrapper classes
   - Improve error handling

4. **Create Samples**
   - Rotating cube
   - Material showcase
   - Camera controls

---

## Getting Help

### Documentation
- **WORK_COMPLETED.md** - What's been done
- **IMPLEMENTATION_ROADMAP.md** - What's next
- **INTEGRATION_LOG.md** - Progress history
- **INDEX.md** - All documentation

### Resources
- Filament: https://github.com/google/filament
- Electron: https://github.com/electron/electron
- Filament Docs: https://google.github.io/filament/

---

**Last Updated**: April 16, 2026
**Status**: Ready to Build
**Next Action**: `cd filament && ./build-for-electron.sh`
