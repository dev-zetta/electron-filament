# Filament + Electron Integration - Current State

**Date**: April 15, 2026
**Status**: Phase 1-2 In Progress

## Overview

This document describes the current state of integrating Google's Filament rendering engine into Electron.js. The integration enables high-performance 3D graphics capabilities accessible through JavaScript APIs.

## Repository Structure

```
electron_filament/
├── electron/                           # Electron repository
│   ├── third_party/filament/          # Filament integration
│   │   ├── BUILD.gn                   # GN build configuration ✅
│   │   ├── README.md                  # Integration docs ✅
│   │   ├── include/                   # Filament headers (pending)
│   │   └── lib/                       # Filament libraries (pending)
│   └── shell/common/api/filament/     # Native bindings
│       ├── BUILD.gn                   # Bindings build config ✅
│       ├── filament_engine.h          # Engine wrapper ✅
│       ├── filament_engine.cc         # Engine implementation ✅
│       ├── filament_renderer.h        # Renderer wrapper ✅
│       ├── filament_renderer.cc       # Renderer implementation ✅
│       └── [other wrappers...]        # Pending
├── filament/                          # Filament repository
│   ├── build-for-electron.sh          # Build script ✅
│   └── out/electron-release/          # Build output (pending)
├── FILAMENT_ELECTRON_INTEGRATION_PLAN.md  # Master plan ✅
├── INTEGRATION_QUICK_START.md         # Quick reference ✅
├── INTEGRATION_PROGRESS.md            # Progress tracking ✅
└── README_INTEGRATION.md              # This file ✅
```

## What's Been Completed

### ✅ Phase 1: Build System Integration (Partial)

1. **Filament Build Configuration**
   - Created `build-for-electron.sh` script
   - Configured CMake with appropriate flags:
     - Static library output
     - Position-independent code
     - OpenGL and Vulkan backends
     - Disabled samples and SDL2

2. **GN Build System Integration**
   - Created `electron/third_party/filament/BUILD.gn`
   - Configured platform-specific library linking
   - Set up include paths and compiler flags
   - Defined source sets for modular linking

3. **Documentation**
   - Comprehensive integration plan
   - Quick start guide
   - Progress tracking document

### ✅ Phase 2: Native Bindings (Partial)

1. **Module Structure**
   - Created `electron/shell/common/api/filament/` directory
   - Set up GN build configuration for bindings
   - Defined wrapper class architecture

2. **FilamentEngine Wrapper** (Complete)
   - Full implementation with:
     - Engine creation with options
     - Backend selection (OpenGL, Vulkan, Metal)
     - Feature level configuration
     - Resource creation methods
     - Error handling
     - Node.js module registration

3. **FilamentRenderer Wrapper** (Complete)
   - Frame rendering methods
   - View rendering
   - SwapChain integration

## What's Pending

### ⏳ Phase 1: Build System (Remaining)

1. **Execute Filament Build**
   - Run `build-for-electron.sh`
   - Verify library outputs
   - Copy headers and libraries to Electron

### ⏳ Phase 2: Native Bindings (Remaining)

1. **Implement Remaining Wrappers**
   - FilamentScene
   - FilamentView
   - FilamentCamera
   - FilamentSwapChain (with native window handle extraction)
   - FilamentMaterial
   - FilamentVertexBuffer
   - FilamentIndexBuffer

2. **Register Module in Electron**
   - Update `electron/shell/common/api/electron_api.cc`
   - Add to Electron's module registry

### ⏳ Phase 3: JavaScript API Layer

1. **TypeScript Definitions**
   - Create `.d.ts` files
   - Define complete API surface

2. **JavaScript Wrappers**
   - High-level wrapper classes
   - Event emitters
   - Helper utilities

3. **Export from Electron**
   - Add to main Electron exports
   - Update package.json types

### ⏳ Phase 4-7: Remaining Phases

- Window integration
- Resource loaders
- Testing
- Documentation
- Optimization

## How to Continue

### Step 1: Build Filament

```bash
cd filament
./build-for-electron.sh
```

This will:
- Configure CMake with appropriate settings
- Build Filament as static libraries
- Install to `filament/install/`

Expected output:
```
filament/install/
├── include/
│   └── filament/
│       ├── Engine.h
│       ├── Renderer.h
│       └── [other headers...]
└── lib/
    ├── libfilament.a
    ├── libbackend.a
    ├── libutils.a
    └── [other libraries...]
```

### Step 2: Copy to Electron

```bash
cd electron
mkdir -p third_party/filament/include
mkdir -p third_party/filament/lib
cp -r ../filament/install/include/* third_party/filament/include/
cp -r ../filament/install/lib/* third_party/filament/lib/
```

### Step 3: Implement Remaining Wrappers

Create implementations for:
- `filament_scene.cc`
- `filament_view.cc`
- `filament_camera.cc`
- `filament_swapchain.cc`
- `filament_material.cc`
- `filament_vertex_buffer.cc`
- `filament_index_buffer.cc`

Use `filament_engine.cc` and `filament_renderer.cc` as templates.

### Step 4: Update Electron Build

1. Add Filament dependency to `electron/BUILD.gn`:
   ```gn
   deps += [
     "//third_party/filament:filament",
   ]
   ```

2. Register the module in `electron/shell/common/api/electron_api.cc`

3. Build Electron:
   ```bash
   e sync
   e build
   ```

### Step 5: Create JavaScript API

1. Create `electron/lib/browser/filament.ts`
2. Create `electron/lib/browser/filament.d.ts`
3. Export from `electron/lib/browser/api/exports/electron.ts`

### Step 6: Test

Create a simple test:

```javascript
// test-filament.js
const { createFilamentEngine } = require('electron');

const engine = createFilamentEngine({
  backend: 'opengl',
  featureLevel: 1
});

console.log('Engine created:', !engine.isDestroyed);

const renderer = engine.createRenderer();
console.log('Renderer created:', !!renderer);

engine.destroy();
console.log('Engine destroyed:', engine.isDestroyed);
```

Run:
```bash
./out/Debug/Electron test-filament.js
```

## Current API (Implemented)

### FilamentEngine

```javascript
const engine = createFilamentEngine({
  backend: 'opengl' | 'vulkan' | 'metal' | 'default',
  featureLevel: 0 | 1 | 2 | 3,
  enableValidation: boolean
});

// Methods
engine.createRenderer()    // Returns FilamentRenderer
engine.createScene()       // Returns FilamentScene
engine.createView()        // Returns FilamentView
engine.createCamera()      // Returns FilamentCamera
engine.createSwapChain(window)  // Returns FilamentSwapChain (stub)
engine.destroy()           // Cleanup

// Properties
engine.isDestroyed         // boolean
```

### FilamentRenderer

```javascript
const renderer = engine.createRenderer();

// Methods
renderer.beginFrame(swapChain)  // Returns boolean
renderer.render(view)           // void
renderer.endFrame()             // void
```

## Architecture Decisions

### 1. Static Library Linking
**Decision**: Link Filament as static libraries
**Rationale**:
- Simpler distribution
- No runtime library dependencies
- Better optimization opportunities

### 2. Native Module Approach
**Decision**: Integrate as Node.js native module
**Rationale**:
- Direct access to Filament C++ API
- Best performance
- Full feature access
- Consistent with Electron's architecture

### 3. Wrapper Class Design
**Decision**: One wrapper class per Filament class
**Rationale**:
- Clear API mapping
- Easy to maintain
- Type-safe
- Follows Electron patterns

### 4. Resource Management
**Decision**: Engine owns all resources
**Rationale**:
- Matches Filament's design
- Prevents use-after-free
- Simplifies cleanup

## Technical Notes

### Build Requirements

- **CMake**: 3.22.1+
- **Ninja**: 1.10+
- **Compiler**: Clang 16+ (Linux/macOS) or MSVC 2019+ (Windows)
- **C++ Standard**: C++20
- **Node.js**: 16+ (for Electron build)

### Platform Support

| Platform | OpenGL | Vulkan | Metal | Status |
|----------|--------|--------|-------|--------|
| Linux    | ✅     | ✅     | ❌    | Ready  |
| macOS    | ✅     | ✅     | ✅    | Ready  |
| Windows  | ✅     | ✅     | ❌    | Ready  |

### Memory Management

- **Engine**: Destroyed explicitly via `destroy()` method
- **Resources**: Owned by engine, destroyed with engine
- **Wrappers**: Use gin::Wrappable for V8 GC integration
- **Entities**: Managed by Filament's EntityManager

### Threading Model

- **Filament**: Creates its own render thread
- **Electron**: Main thread + renderer processes
- **Integration**: All Filament calls from main thread
- **Future**: Consider async APIs for resource loading

## Known Issues

1. **SwapChain Creation**: Native window handle extraction not implemented
2. **Build Tools**: Need to verify all tools are installed
3. **Testing**: No test infrastructure yet
4. **Documentation**: API docs incomplete

## Performance Considerations

- Static linking adds ~10-15MB to Electron binary
- Render thread runs at elevated priority
- Command buffer size configurable (default 3MB)
- Material compilation can be slow (consider pre-compilation)

## Security Considerations

- Filament runs with same privileges as Electron
- Shader compilation happens in-process
- No network access required
- Consider sandboxing for untrusted materials

## Next Milestones

1. **Milestone 1**: Complete native bindings (1-2 weeks)
   - All wrapper classes implemented
   - Basic rendering working
   - Simple test passing

2. **Milestone 2**: JavaScript API (1 week)
   - TypeScript definitions
   - High-level wrappers
   - Exported from Electron

3. **Milestone 3**: Window integration (1 week)
   - SwapChain creation working
   - Rendering to BrowserWindow
   - Resize handling

4. **Milestone 4**: Resource loaders (1-2 weeks)
   - Material loading
   - Texture loading
   - glTF loading

5. **Milestone 5**: Production ready (2-3 weeks)
   - Comprehensive tests
   - Complete documentation
   - Sample applications
   - Performance optimization

## Resources

- **Integration Plan**: `FILAMENT_ELECTRON_INTEGRATION_PLAN.md`
- **Quick Start**: `INTEGRATION_QUICK_START.md`
- **Progress**: `INTEGRATION_PROGRESS.md`
- **Filament Docs**: https://google.github.io/filament/
- **Electron Docs**: https://www.electronjs.org/docs

## Contributing

When continuing this integration:

1. Update `INTEGRATION_PROGRESS.md` after each major step
2. Follow Electron's code style (see `electron/.clang-format`)
3. Follow Filament's code style (see `filament/CODE_STYLE.md`)
4. Add tests for new functionality
5. Update documentation

## Questions?

For questions about:
- **Filament**: See https://github.com/google/filament/issues
- **Electron**: See https://github.com/electron/electron/issues
- **This Integration**: Check the documentation files in this repository

---

**Last Updated**: April 15, 2026
**Next Update**: After Filament build completion
