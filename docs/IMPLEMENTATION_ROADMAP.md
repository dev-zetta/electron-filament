# Implementation Roadmap - Next Steps

**Created**: April 15, 2026
**Purpose**: Detailed roadmap for completing the integration
**Status**: Ready to execute

---

## Current State Summary

### ✅ Completed (35%)
- Comprehensive documentation (10+ files)
- Build system configuration (GN + CMake)
- Core native bindings (5/9 wrappers complete)
- Corrected integration approach (reference, not copy)

### 🚧 In Progress
- Filament library build
- Stub implementations
- Testing infrastructure

### ⏳ Pending
- JavaScript API layer
- Window integration
- Resource loaders
- Sample applications

---

## Phase 2A: Complete Native Bindings (Current Priority)

### Task 2A.1: Build Filament Libraries

**Estimated Time**: 30-60 minutes
**Priority**: HIGH
**Blocker**: Yes (required for all subsequent work)

#### Steps:
```bash
cd filament

# Configure build
mkdir -p out/electron-release
cd out/electron-release

cmake -G Ninja \
  -DCMAKE_BUILD_TYPE=Release \
  -DCMAKE_INSTALL_PREFIX=../../install \
  -DCMAKE_POSITION_INDEPENDENT_CODE=ON \
  -DFILAMENT_SUPPORTS_OPENGL=ON \
  -DFILAMENT_SUPPORTS_VULKAN=ON \
  -DFILAMENT_SUPPORTS_METAL=OFF \
  -DFILAMENT_BUILD_FILAMAT=ON \
  -DFILAMENT_SKIP_SAMPLES=ON \
  -DFILAMENT_SKIP_SDL2=ON \
  ../..

# Build
ninja

# Install
ninja install
```

#### Expected Output:
```
filament/install/
├── include/
│   └── filament/
│       ├── Engine.h
│       ├── Renderer.h
│       ├── Scene.h
│       └── [other headers...]
└── lib/
    ├── libfilament.a
    ├── libbackend.a
    ├── libutils.a
    ├── libfilamat.a
    └── [other libraries...]
```

#### Verification:
```bash
# Check headers
ls -la filament/install/include/filament/Engine.h

# Check libraries
ls -la filament/install/lib/libfilament.a

# Check library size (should be ~10-50MB)
du -sh filament/install/lib/
```

#### Documentation Update:
After completion, update `INTEGRATION_LOG.md`:
```markdown
### Step 2: Build Filament Libraries ✅
**Status**: Complete
**Time**: XX minutes
**Output**: Libraries in filament/install/
```

---

### Task 2A.2: Set Up Filament Reference

**Estimated Time**: 5 minutes
**Priority**: HIGH
**Depends On**: Task 2A.1

#### Steps:
```bash
# Set environment variable
export FILAMENT_DIR=$(pwd)/filament
echo 'export FILAMENT_DIR='$(pwd)'/filament' >> ~/.bashrc

# Verify
echo $FILAMENT_DIR
ls $FILAMENT_DIR/install/include/filament/Engine.h
```

#### Verification:
```bash
# Test GN can find Filament
cd electron
gn gen out/Debug --args='enable_filament=true'
# Should not show errors about missing Filament
```

---

### Task 2A.3: Complete SwapChain Implementation

**Estimated Time**: 4-6 hours
**Priority**: HIGH
**Depends On**: Task 2A.2

#### Current State:
- Header: Complete (structure defined)
- Implementation: Stub (needs native window handle extraction)

#### Implementation Plan:

**File**: `electron/shell/common/api/filament/filament_swapchain.cc`

**Add includes**:
```cpp
#include "shell/browser/native_window.h"

#if defined(OS_LINUX)
  #include <X11/Xlib.h>
#elif defined(OS_MAC)
  #include <Cocoa/Cocoa.h>
#elif defined(OS_WIN)
  #include <windows.h>
#endif
```

**Update FilamentEngine::CreateSwapChain**:
```cpp
v8::Local<v8::Value> FilamentEngine::CreateSwapChain(
    v8::Isolate* isolate,
    v8::Local<v8::Value> window_handle) {

  if (!engine_) {
    gin_helper::ErrorThrower(isolate).ThrowError("Engine not initialized");
    return v8::Null(isolate);
  }

  // Extract NativeWindow from JavaScript
  gin::Handle<NativeWindow> native_window;
  if (!gin::ConvertFromV8(isolate, window_handle, &native_window)) {
    gin_helper::ErrorThrower(isolate).ThrowError("Invalid window handle");
    return v8::Null(isolate);
  }

  void* native_handle = nullptr;

#if defined(OS_LINUX)
  // Get X11 Window handle
  native_handle = reinterpret_cast<void*>(
      native_window->GetAcceleratedWidget());
#elif defined(OS_MAC)
  // Get NSView
  NSView* view = native_window->GetNativeNSView();
  native_handle = (__bridge void*)view;
#elif defined(OS_WIN)
  // Get HWND
  native_handle = native_window->GetAcceleratedWidget();
#endif

  if (!native_handle) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Failed to get native window handle");
    return v8::Null(isolate);
  }

  auto* swap_chain = engine_->createSwapChain(native_handle);
  if (!swap_chain) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Failed to create swap chain");
    return v8::Null(isolate);
  }

  return FilamentSwapChain::Create(isolate, this, swap_chain).ToV8();
}
```

#### Testing:
```javascript
const { BrowserWindow } = require('electron');
const { createFilamentEngine } = require('electron');

const win = new BrowserWindow({ width: 800, height: 600 });
const engine = createFilamentEngine({ backend: 'opengl' });
const swapChain = engine.createSwapChain(win);

console.log('SwapChain created:', !!swapChain);
```

#### Documentation Update:
```markdown
### Task 2A.3: Complete SwapChain Implementation ✅
**Status**: Complete
**Changes**: Added native window handle extraction for Linux/macOS/Windows
**Testing**: SwapChain creation from BrowserWindow works
```

---

### Task 2A.4: Implement Buffer Data Upload

**Estimated Time**: 3-4 hours
**Priority**: HIGH
**Depends On**: Task 2A.2

#### Files to Update:
1. `filament_vertex_buffer.cc`
2. `filament_index_buffer.cc`

#### Implementation:

**VertexBuffer::SetBufferAt**:
```cpp
void FilamentVertexBuffer::SetBufferAt(uint8_t buffer_index,
                                         v8::Local<v8::Value> data) {
  if (!buffer_ || !engine_) {
    return;
  }

  if (!data->IsTypedArray()) {
    // Error: data must be TypedArray
    return;
  }

  v8::Local<v8::TypedArray> typed_array = data.As<v8::TypedArray>();
  v8::Local<v8::ArrayBuffer> array_buffer = typed_array->Buffer();

  size_t byte_length = typed_array->ByteLength();
  size_t byte_offset = typed_array->ByteOffset();

  // Get pointer to data
  std::shared_ptr<v8::BackingStore> backing_store =
      array_buffer->GetBackingStore();
  void* data_ptr = static_cast<uint8_t*>(backing_store->Data()) + byte_offset;

  // Create buffer descriptor
  // Note: We need to copy the data as JavaScript may modify the array
  void* copy = malloc(byte_length);
  memcpy(copy, data_ptr, byte_length);

  auto callback = [](void* buffer, size_t size, void* user) {
    free(buffer);
  };

  filament::VertexBuffer::BufferDescriptor descriptor(
      copy, byte_length, callback, nullptr);

  buffer_->setBufferAt(*engine_->GetEngine(), buffer_index,
                       std::move(descriptor));
}
```

**IndexBuffer::SetBuffer**:
```cpp
void FilamentIndexBuffer::SetBuffer(v8::Local<v8::Value> data) {
  if (!buffer_ || !engine_) {
    return;
  }

  if (!data->IsTypedArray()) {
    return;
  }

  v8::Local<v8::TypedArray> typed_array = data.As<v8::TypedArray>();
  v8::Local<v8::ArrayBuffer> array_buffer = typed_array->Buffer();

  size_t byte_length = typed_array->ByteLength();
  size_t byte_offset = typed_array->ByteOffset();

  std::shared_ptr<v8::BackingStore> backing_store =
      array_buffer->GetBackingStore();
  void* data_ptr = static_cast<uint8_t*>(backing_store->Data()) + byte_offset;

  // Copy data
  void* copy = malloc(byte_length);
  memcpy(copy, data_ptr, byte_length);

  auto callback = [](void* buffer, size_t size, void* user) {
    free(buffer);
  };

  filament::IndexBuffer::BufferDescriptor descriptor(
      copy, byte_length, callback, nullptr);

  buffer_->setBuffer(*engine_->GetEngine(), std::move(descriptor));
}
```

#### Testing:
```javascript
const engine = createFilamentEngine();

// Create vertex buffer
const vb = engine.createVertexBuffer({
  vertexCount: 3,
  attributes: [{ type: 'float3', attribute: 'position' }]
});

// Upload data
const vertices = new Float32Array([
  0.0,  0.5, 0.0,
 -0.5, -0.5, 0.0,
  0.5, -0.5, 0.0
]);
vb.setBufferAt(0, vertices);

console.log('Vertex data uploaded');
```

---

### Task 2A.5: Implement Material System

**Estimated Time**: 4-6 hours
**Priority**: MEDIUM
**Depends On**: Task 2A.2

#### Implementation:

**Add to FilamentEngine**:
```cpp
v8::Local<v8::Value> FilamentEngine::CreateMaterial(
    v8::Isolate* isolate,
    v8::Local<v8::Value> package_data) {

  if (!engine_) {
    gin_helper::ErrorThrower(isolate).ThrowError("Engine not initialized");
    return v8::Null(isolate);
  }

  // Extract buffer data
  if (!package_data->IsArrayBuffer() && !package_data->IsTypedArray()) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Material package must be ArrayBuffer or TypedArray");
    return v8::Null(isolate);
  }

  v8::Local<v8::ArrayBuffer> buffer;
  size_t byte_offset = 0;
  size_t byte_length = 0;

  if (package_data->IsTypedArray()) {
    v8::Local<v8::TypedArray> typed_array =
        package_data.As<v8::TypedArray>();
    buffer = typed_array->Buffer();
    byte_offset = typed_array->ByteOffset();
    byte_length = typed_array->ByteLength();
  } else {
    buffer = package_data.As<v8::ArrayBuffer>();
    byte_length = buffer->ByteLength();
  }

  std::shared_ptr<v8::BackingStore> backing_store =
      buffer->GetBackingStore();
  void* data = static_cast<uint8_t*>(backing_store->Data()) + byte_offset;

  auto* material = filament::Material::Builder()
      .package(data, byte_length)
      .build(*engine_);

  if (!material) {
    gin_helper::ErrorThrower(isolate).ThrowError(
        "Failed to create material");
    return v8::Null(isolate);
  }

  return FilamentMaterial::Create(isolate, this, material).ToV8();
}
```

---

## Phase 2B: Build Electron with Filament

### Task 2B.1: Update Electron BUILD.gn

**Estimated Time**: 30 minutes
**Priority**: HIGH
**Depends On**: Task 2A.1

#### File: `electron/BUILD.gn`

**Add dependency**:
```gn
source_set("electron_lib") {
  # ... existing code ...

  deps += [
    "//third_party/filament:filament",
    "shell/common/api/filament:filament_bindings",
  ]
}
```

---

### Task 2B.2: Build Electron

**Estimated Time**: 1-2 hours (first build)
**Priority**: HIGH
**Depends On**: Task 2B.1

#### Steps:
```bash
cd electron

# Set up build tools (if not already done)
e init electron-filament --root=. --bootstrap testing

# Sync dependencies
e sync

# Build
e build

# Or for release
e build -c Release
```

#### Expected Output:
```
Electron binary: out/Debug/Electron
Size: ~150-200MB (with Filament)
```

#### Verification:
```bash
./out/Debug/Electron --version
# Should print Electron version
```

---

### Task 2B.3: Test Native Bindings

**Estimated Time**: 1-2 hours
**Priority**: HIGH
**Depends On**: Task 2B.2

#### Create Test Script:

**File**: `test-filament-basic.js`
```javascript
const { createFilamentEngine } = require('electron');

console.log('=== Filament Integration Test ===\n');

try {
  // Test 1: Engine creation
  console.log('Test 1: Creating engine...');
  const engine = createFilamentEngine({
    backend: 'opengl',
    featureLevel: 1
  });
  console.log('✓ Engine created');
  console.log('  isDestroyed:', engine.isDestroyed);

  // Test 2: Renderer creation
  console.log('\nTest 2: Creating renderer...');
  const renderer = engine.createRenderer();
  console.log('✓ Renderer created');

  // Test 3: Scene creation
  console.log('\nTest 3: Creating scene...');
  const scene = engine.createScene();
  console.log('✓ Scene created');

  // Test 4: View creation
  console.log('\nTest 4: Creating view...');
  const view = engine.createView();
  console.log('✓ View created');

  // Test 5: Camera creation
  console.log('\nTest 5: Creating camera...');
  const camera = engine.createCamera();
  console.log('✓ Camera created');

  // Test 6: View configuration
  console.log('\nTest 6: Configuring view...');
  view.setScene(scene);
  view.setCamera(camera);
  view.setViewport(0, 0, 800, 600);
  console.log('✓ View configured');

  // Test 7: Camera configuration
  console.log('\nTest 7: Configuring camera...');
  camera.setProjection(45, 16/9, 0.1, 100);
  camera.lookAt([0, 0, 5], [0, 0, 0], [0, 1, 0]);
  console.log('✓ Camera configured');

  // Test 8: Cleanup
  console.log('\nTest 8: Destroying engine...');
  engine.destroy();
  console.log('✓ Engine destroyed');
  console.log('  isDestroyed:', engine.isDestroyed);

  console.log('\n=== All Tests Passed! ===');
  process.exit(0);

} catch (error) {
  console.error('\n❌ Test Failed:', error.message);
  console.error(error.stack);
  process.exit(1);
}
```

#### Run Test:
```bash
./out/Debug/Electron test-filament-basic.js
```

#### Expected Output:
```
=== Filament Integration Test ===

Test 1: Creating engine...
✓ Engine created
  isDestroyed: false

Test 2: Creating renderer...
✓ Renderer created

Test 3: Creating scene...
✓ Scene created

Test 4: Creating view...
✓ View created

Test 5: Creating camera...
✓ Camera created

Test 6: Configuring view...
✓ View configured

Test 7: Configuring camera...
✓ Camera configured

Test 8: Destroying engine...
✓ Engine destroyed
  isDestroyed: true

=== All Tests Passed! ===
```

---

## Phase 3: JavaScript API Layer

### Task 3.1: Create TypeScript Definitions

**Estimated Time**: 4-6 hours
**Priority**: MEDIUM
**Depends On**: Task 2B.3

#### File: `electron/lib/browser/filament.d.ts`

```typescript
declare namespace Electron {
  interface FilamentEngineOptions {
    backend?: 'opengl' | 'vulkan' | 'metal' | 'default';
    featureLevel?: 0 | 1 | 2 | 3;
    enableValidation?: boolean;
  }

  class FilamentEngine {
    constructor(options?: FilamentEngineOptions);
    createRenderer(): FilamentRenderer;
    createScene(): FilamentScene;
    createView(): FilamentView;
    createCamera(): FilamentCamera;
    createSwapChain(window: BrowserWindow): FilamentSwapChain;
    createMaterial(packageData: ArrayBuffer | Uint8Array): FilamentMaterial;
    destroy(): void;
    readonly isDestroyed: boolean;
  }

  class FilamentRenderer {
    beginFrame(swapChain: FilamentSwapChain): boolean;
    render(view: FilamentView): void;
    endFrame(): void;
  }

  class FilamentScene {
    addEntity(entityId: number): void;
    removeEntity(entityId: number): void;
    setSkybox(skybox: FilamentSkybox): void;
    setIndirectLight(ibl: FilamentIndirectLight): void;
  }

  class FilamentView {
    setScene(scene: FilamentScene): void;
    setCamera(camera: FilamentCamera): void;
    setViewport(x: number, y: number, width: number, height: number): void;
    setPostProcessingEnabled(enabled: boolean): void;
  }

  class FilamentCamera {
    setProjection(fov: number, aspect: number, near: number, far: number): void;
    setProjectionOrtho(
      left: number,
      right: number,
      bottom: number,
      top: number,
      near: number,
      far: number
    ): void;
    lookAt(
      eye: [number, number, number],
      center: [number, number, number],
      up: [number, number, number]
    ): void;
    setExposure(aperture: number, shutterSpeed: number, sensitivity: number): void;
  }

  class FilamentSwapChain {}
  class FilamentMaterial {}
  class FilamentVertexBuffer {}
  class FilamentIndexBuffer {}
}
```

---

### Task 3.2: Create JavaScript Wrapper

**Estimated Time**: 4-6 hours
**Priority**: MEDIUM
**Depends On**: Task 3.1

#### File: `electron/lib/browser/filament.ts`

```typescript
import { EventEmitter } from 'events';

const binding = process._linkedBinding('electron_common_filament');

export class FilamentEngine extends EventEmitter {
  private _engine: any;

  constructor(options?: Electron.FilamentEngineOptions) {
    super();
    this._engine = binding.createFilamentEngine(options || {});

    if (!this._engine) {
      throw new Error('Failed to create Filament engine');
    }
  }

  createRenderer(): FilamentRenderer {
    const renderer = this._engine.createRenderer();
    return new FilamentRenderer(renderer);
  }

  createScene(): FilamentScene {
    const scene = this._engine.createScene();
    return new FilamentScene(scene);
  }

  createView(): FilamentView {
    const view = this._engine.createView();
    return new FilamentView(view);
  }

  createCamera(): FilamentCamera {
    const camera = this._engine.createCamera();
    return new FilamentCamera(camera);
  }

  createSwapChain(window: Electron.BrowserWindow): FilamentSwapChain {
    const swapChain = this._engine.createSwapChain(window);
    return new FilamentSwapChain(swapChain);
  }

  destroy(): void {
    this._engine.destroy();
    this.emit('destroyed');
  }

  get isDestroyed(): boolean {
    return this._engine.isDestroyed;
  }
}

export class FilamentRenderer {
  constructor(private _renderer: any) {}

  beginFrame(swapChain: FilamentSwapChain): boolean {
    return this._renderer.beginFrame(swapChain._swapChain);
  }

  render(view: FilamentView): void {
    this._renderer.render(view._view);
  }

  endFrame(): void {
    this._renderer.endFrame();
  }
}

export class FilamentScene {
  constructor(public _scene: any) {}

  addEntity(entityId: number): void {
    this._scene.addEntity(entityId);
  }

  removeEntity(entityId: number): void {
    this._scene.removeEntity(entityId);
  }
}

export class FilamentView {
  constructor(public _view: any) {}

  setScene(scene: FilamentScene): void {
    this._view.setScene(scene._scene);
  }

  setCamera(camera: FilamentCamera): void {
    this._view.setCamera(camera._camera);
  }

  setViewport(x: number, y: number, width: number, height: number): void {
    this._view.setViewport(x, y, width, height);
  }

  setPostProcessingEnabled(enabled: boolean): void {
    this._view.setPostProcessingEnabled(enabled);
  }
}

export class FilamentCamera {
  constructor(public _camera: any) {}

  setProjection(fov: number, aspect: number, near: number, far: number): void {
    this._camera.setProjection(fov, aspect, near, far);
  }

  setProjectionOrtho(
    left: number,
    right: number,
    bottom: number,
    top: number,
    near: number,
    far: number
  ): void {
    this._camera.setProjectionOrtho(left, right, bottom, top, near, far);
  }

  lookAt(
    eye: [number, number, number],
    center: [number, number, number],
    up: [number, number, number]
  ): void {
    this._camera.lookAt(eye, center, up);
  }

  setExposure(aperture: number, shutterSpeed: number, sensitivity: number): void {
    this._camera.setExposure(aperture, shutterSpeed, sensitivity);
  }
}

export class FilamentSwapChain {
  constructor(public _swapChain: any) {}
}
```

---

## Timeline Summary

| Phase | Tasks | Estimated Time | Priority |
|-------|-------|----------------|----------|
| 2A.1 | Build Filament | 30-60 min | HIGH |
| 2A.2 | Set up reference | 5 min | HIGH |
| 2A.3 | SwapChain impl | 4-6 hours | HIGH |
| 2A.4 | Buffer upload | 3-4 hours | HIGH |
| 2A.5 | Material system | 4-6 hours | MEDIUM |
| 2B.1 | Update BUILD.gn | 30 min | HIGH |
| 2B.2 | Build Electron | 1-2 hours | HIGH |
| 2B.3 | Test bindings | 1-2 hours | HIGH |
| 3.1 | TypeScript defs | 4-6 hours | MEDIUM |
| 3.2 | JS wrapper | 4-6 hours | MEDIUM |

**Total Estimated Time**: 23-37 hours (3-5 days)

---

## Success Criteria

- [ ] Filament builds successfully
- [ ] Electron builds with Filament
- [ ] Basic test script passes
- [ ] Can create engine, renderer, scene, view, camera
- [ ] SwapChain creation works
- [ ] Buffer data upload works
- [ ] JavaScript API is functional
- [ ] No memory leaks
- [ ] Documentation is updated

---

**Next Action**: Execute Task 2A.1 (Build Filament)

**Command**: `cd filament && ./build-for-electron.sh`
