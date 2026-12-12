# Build Instructions - Execute Now

**Status**: Ready to Build
**Estimated Time**: 2-4 hours total
**Date**: April 16, 2026

---

## Prerequisites Installation

### Install Ninja (Required)
```bash
# On Fedora/RHEL
sudo dnf install -y ninja-build

# Verify installation
ninja --version
```

### Verify Other Tools
```bash
cmake --version    # Should show version 3.x
node --version     # Should show version 18+
python3 --version  # Should show version 3.x
```

---

## Step 1: Build Filament (30-60 minutes)

### Navigate to Filament Directory
```bash
cd filament
```

### Execute Build Script
```bash
./build-for-electron.sh
```

### What This Does
- Configures CMake with Release build
- Builds all Filament libraries
- Installs to `filament/install/`
- Creates static libraries (.a files)

### Expected Output
```
==========================================
Building Filament for Electron
==========================================

Configuring CMake...
-- The C compiler identification is GNU
-- The CXX compiler identification is GNU
-- Configuring done
-- Generating done

Building Filament...
[1/500] Building CXX object...
[2/500] Building CXX object...
...
[500/500] Linking CXX static library...

Installing Filament...
-- Install configuration: "Release"
-- Installing: install/lib/libfilament.a
-- Installing: install/lib/libbackend.a
...

==========================================
Build complete!
Libraries installed to: install
==========================================
```

### Verify Build Success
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

### If Build Fails
Check the error message and:
1. Ensure all dependencies are installed
2. Check CMake version (need 3.19+)
3. Check available disk space (need ~5GB)
4. Review build log: `cat out/electron-release/CMakeFiles/CMakeError.log`

---

## Step 2: Set Environment Variable (1 minute)

### Set FILAMENT_DIR
```bash
# From the filament directory
export FILAMENT_DIR=$(pwd)

# Verify it's set
echo $FILAMENT_DIR
# Should print: /path/to/electron_filament/filament
```

### Make It Permanent (Optional)
```bash
# Add to your shell profile
echo "export FILAMENT_DIR=$(pwd)" >> ~/.bashrc

# Reload shell
source ~/.bashrc
```

---

## Step 3: Build Electron (1-2 hours)

### Navigate to Electron Directory
```bash
cd ../electron
```

### Sync Dependencies (if needed)
```bash
# Check if 'e' command exists
which e

# If not, you may need to use npm/yarn to build
# Or follow Electron's build instructions
```

### Build Electron
```bash
# Using Electron's build tools
e sync
e build

# Or using GN/Ninja directly
gn gen out/Debug
ninja -C out/Debug electron
```

### What This Does
- Configures GN with Filament integration
- Compiles all Electron source code
- Links Filament libraries
- Creates Electron binary

### Expected Output
```
Syncing dependencies...
✓ Dependencies synced

Generating build files...
✓ Build files generated

Building Electron...
[1/5000] CXX obj/electron/shell/common/api/filament/filament_engine.o
[2/5000] CXX obj/electron/shell/common/api/filament/filament_renderer.o
...
[5000/5000] LINK ./electron

✓ Build complete!
```

### Verify Build Success
```bash
# Check Electron binary exists
ls -lh out/Debug/Electron

# Check size (should be ~150-200MB with Filament)
du -sh out/Debug/Electron

# Test it runs
./out/Debug/Electron --version
```

### If Build Fails
Common issues:
1. **FILAMENT_DIR not set**: Run `export FILAMENT_DIR=/path/to/filament`
2. **Missing dependencies**: Run `e sync` again
3. **GN errors**: Check `electron/BUILD.gn` syntax
4. **Linker errors**: Verify Filament libraries exist

---

## Step 4: Run Tests (5 minutes)

### Run Basic Test Suite
```bash
# From electron directory
./out/Debug/Electron ../test-filament-basic.js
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

Test: Error handling - Invalid backend...
✓ PASSED

Test: Error handling - Invalid feature level...
✓ PASSED

Test: Error handling - Null window handle...
✓ PASSED

=================================
Tests Passed: 18
Tests Failed: 0
=================================

✅ All tests passed!
```

### If Tests Fail
1. Check error messages
2. Verify Filament libraries are linked
3. Check for missing symbols
4. Run with debug output: `./out/Debug/Electron --enable-logging ../test-filament-basic.js`

---

## Step 5: Run Sample Applications (5 minutes)

### Run Basic Sample
```bash
./out/Debug/Electron ../sample-filament-app.js
```

### Run Rotating Cube Sample
```bash
./out/Debug/Electron ../sample-rotating-cube.js
```

### Run Complete Rendering Sample
```bash
./out/Debug/Electron ../sample-complete-rendering.js
```

### Run Advanced Features Sample
```bash
./out/Debug/Electron ../sample-advanced-features.js
```

### Expected Behavior
- Window opens with 3D rendering
- FPS counter displays in UI
- Objects animate smoothly
- No crashes or errors
- Clean shutdown on close

---

## Troubleshooting

### Problem: Ninja not found
```bash
# Fedora/RHEL
sudo dnf install ninja-build

# Ubuntu/Debian
sudo apt-get install ninja-build

# macOS
brew install ninja
```

### Problem: CMake version too old
```bash
# Check version
cmake --version

# Need 3.19+, upgrade if necessary
# Fedora
sudo dnf upgrade cmake

# Ubuntu (may need PPA)
sudo apt-get install cmake
```

### Problem: FILAMENT_DIR not set
```bash
# Set it manually
export FILAMENT_DIR=/path/to/electron_filament/filament

# Verify
echo $FILAMENT_DIR
ls $FILAMENT_DIR/install/lib/
```

### Problem: Filament build fails
```bash
# Check dependencies
sudo dnf install gcc-c++ make

# Check disk space
df -h

# Clean and rebuild
cd filament
rm -rf out/electron-release
./build-for-electron.sh
```

### Problem: Electron build fails
```bash
# Verify FILAMENT_DIR
echo $FILAMENT_DIR

# Check Filament libraries exist
ls $FILAMENT_DIR/install/lib/libfilament.a

# Clean and rebuild
cd electron
rm -rf out/Debug
e build
```

### Problem: Tests crash
```bash
# Run with debug output
./out/Debug/Electron --enable-logging ../test-filament-basic.js

# Check for missing libraries
ldd ./out/Debug/Electron | grep "not found"

# Check Filament symbols
nm ./out/Debug/Electron | grep filament
```

---

## Quick Command Summary

```bash
# 1. Install Ninja
sudo dnf install -y ninja-build

# 2. Build Filament
cd filament
./build-for-electron.sh

# 3. Set environment
export FILAMENT_DIR=$(pwd)

# 4. Build Electron
cd ../electron
e sync
e build

# 5. Run tests
./out/Debug/Electron ../test-filament-basic.js

# 6. Run samples
./out/Debug/Electron ../sample-advanced-features.js
```

---

## Time Estimates

| Step | Time | Can Parallelize? |
|------|------|------------------|
| Install Ninja | 1 min | No |
| Build Filament | 30-60 min | No |
| Set Environment | 1 min | No |
| Build Electron | 60-120 min | No |
| Run Tests | 5 min | No |
| Run Samples | 5 min | Yes |
| **Total** | **2-4 hours** | - |

---

## Success Indicators

### Filament Build Success ✅
- [ ] No compilation errors
- [ ] `install/lib/libfilament.a` exists (~10-20MB)
- [ ] `install/lib/libbackend.a` exists (~5-10MB)
- [ ] `install/include/filament/Engine.h` exists
- [ ] Total library size ~10-50MB

### Electron Build Success ✅
- [ ] No compilation errors
- [ ] `out/Debug/Electron` exists (~150-200MB)
- [ ] `./out/Debug/Electron --version` works
- [ ] No missing library errors

### Tests Success ✅
- [ ] All 18 tests pass
- [ ] No crashes
- [ ] No memory errors
- [ ] Clean exit (code 0)

### Samples Success ✅
- [ ] Window opens
- [ ] 3D rendering visible
- [ ] FPS counter works
- [ ] Animations smooth
- [ ] No crashes

---

## What to Do After Success

### 1. Verify Everything Works
```bash
# Run all tests
./out/Debug/Electron ../test-filament-basic.js

# Run all samples
./out/Debug/Electron ../sample-filament-app.js
./out/Debug/Electron ../sample-rotating-cube.js
./out/Debug/Electron ../sample-complete-rendering.js
./out/Debug/Electron ../sample-advanced-features.js
```

### 2. Check Performance
- Monitor FPS (should be ~60)
- Check memory usage (should be stable)
- Verify no memory leaks
- Test window resize

### 3. Update Documentation
```bash
# Update status
echo "Build completed: $(date)" >> BUILD_LOG.txt

# Document any issues encountered
# Document build times
# Document system specs
```

### 4. Next Development Steps
- Add texture loading
- Implement glTF loader
- Add skybox and IBL
- Create more samples
- Optimize performance

---

## Getting Help

### Documentation
- **Build Guide**: [QUICK_BUILD_GUIDE.md](../QUICK_BUILD_GUIDE.md)
- **API Reference**: [JAVASCRIPT_API_GUIDE.md](../JAVASCRIPT_API_GUIDE.md)
- **Project Status**: [PROJECT_STATUS.md](PROJECT_STATUS.md)
- **Complete Summary**: [INTEGRATION_COMPLETE_SUMMARY.md](INTEGRATION_COMPLETE_SUMMARY.md)

### External Resources
- **Filament Build**: https://github.com/google/filament/blob/main/BUILDING.md
- **Electron Build**: https://github.com/electron/electron/blob/main/docs/development/build-instructions-linux.md
- **CMake Docs**: https://cmake.org/documentation/
- **Ninja Docs**: https://ninja-build.org/manual.html

---

## Notes

- First build will take longest (1-2 hours for Electron)
- Subsequent builds are much faster (incremental)
- Use `-j` flag with ninja for parallel builds: `ninja -j8`
- Consider using `ccache` to speed up rebuilds
- Monitor system resources during build (CPU, RAM, disk)

---

**Created**: April 16, 2026
**Status**: Ready to Execute
**Next Action**: Install Ninja, then run build commands

---

## Execute Now

```bash
# Copy and paste these commands:

# 1. Install Ninja
sudo dnf install -y ninja-build

# 2. Build Filament (30-60 min)
cd filament && ./build-for-electron.sh

# 3. Set environment
export FILAMENT_DIR=$(pwd)

# 4. Build Electron (1-2 hours)
cd ../electron && e sync && e build

# 5. Test it
./out/Debug/Electron ../test-filament-basic.js
```

**Good luck! 🚀**
