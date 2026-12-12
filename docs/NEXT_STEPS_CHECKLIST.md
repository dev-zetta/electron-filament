# Next Steps Checklist

**For the next developer continuing this integration**

## Immediate Actions (Do First)

### 1. Build Filament ⏳
```bash
cd filament
./build-for-electron.sh
```

**Expected Duration**: 30-60 minutes
**Expected Output**: Libraries in `filament/install/`

**Verify**:
- [ ] `filament/install/include/filament/` contains headers
- [ ] `filament/install/lib/` contains `.a` files (Linux/Mac) or `.lib` files (Windows)
- [ ] No build errors in output

### 2. Copy to Electron ⏳
```bash
cd electron
mkdir -p third_party/filament/include
mkdir -p third_party/filament/lib
cp -r ../filament/install/include/* third_party/filament/include/
cp -r ../filament/install/lib/* third_party/filament/lib/
```

**Verify**:
- [ ] `electron/third_party/filament/include/filament/Engine.h` exists
- [ ] `electron/third_party/filament/lib/libfilament.a` exists (or `.lib` on Windows)

### 3. Update Electron Build Files ⏳

**File**: `electron/BUILD.gn`

Add to the `electron_lib` source_set:
```gn
deps += [
  "//third_party/filament:filament",
]
```

**Verify**:
- [ ] Added dependency to BUILD.gn
- [ ] No syntax errors in BUILD.gn

### 4. Register Native Module ⏳

**File**: `electron/shell/common/api/electron_api.cc`

Add include:
```cpp
#include "shell/common/api/filament/filament_engine.h"
```

The module is already registered in `filament_engine.cc` via:
```cpp
NODE_LINKED_BINDING_CONTEXT_AWARE(electron_common_filament, Initialize)
```

**Verify**:
- [ ] Module registration exists in filament_engine.cc

### 5. Build Electron ⏳
```bash
cd electron
e sync
e build
```

**Expected Duration**: 1-2 hours (first build)
**Expected Output**: Electron binary in `out/Debug/Electron` or `out/Release/Electron`

**Verify**:
- [ ] Build completes without errors
- [ ] Electron binary exists
- [ ] Can run `./out/Debug/Electron --version`

### 6. Test Basic Functionality ⏳

Create `test-filament.js`:
```javascript
const { createFilamentEngine } = require('electron');

console.log('Testing Filament integration...');

try {
  const engine = createFilamentEngine({
    backend: 'opengl',
    featureLevel: 1
  });

  console.log('✓ Engine created');
  console.log('✓ Engine is destroyed:', engine.isDestroyed);

  const renderer = engine.createRenderer();
  console.log('✓ Renderer created');

  const scene = engine.createScene();
  console.log('✓ Scene created');

  const view = engine.createView();
  console.log('✓ View created');

  const camera = engine.createCamera();
  console.log('✓ Camera created');

  engine.destroy();
  console.log('✓ Engine destroyed:', engine.isDestroyed);

  console.log('\n✅ All tests passed!');
} catch (error) {
  console.error('❌ Test failed:', error);
  process.exit(1);
}
```

Run:
```bash
./out/Debug/Electron test-filament.js
```

**Verify**:
- [ ] Script runs without errors
- [ ] All checkmarks appear
- [ ] No memory leaks (run with valgrind on Linux)

## Short Term Tasks (Next 1-2 Weeks)

### 7. Complete SwapChain Implementation 🔴 HIGH PRIORITY

**File**: `electron/shell/common/api/filament/filament_engine.cc`

**Method**: `FilamentEngine::CreateSwapChain`

**Task**: Extract native window handle from BrowserWindow

**Platform-specific code needed**:

```cpp
// Linux (X11)
#if defined(OS_LINUX)
  #include <X11/Xlib.h>
  Window xwindow = /* extract from BrowserWindow */;
  void* native_handle = reinterpret_cast<void*>(xwindow);
#endif

// macOS
#if defined(OS_MAC)
  NSView* view = /* extract from BrowserWindow */;
  void* native_handle = (__bridge void*)view;
#endif

// Windows
#if defined(OS_WIN)
  HWND hwnd = /* extract from BrowserWindow */;
  void* native_handle = hwnd;
#endif

auto* swap_chain = engine_->createSwapChain(native_handle);
```

**Reference**: Look at how Electron's `NativeWindow` class exposes native handles

**Verify**:
- [ ] Can create SwapChain from BrowserWindow
- [ ] SwapChain is valid
- [ ] Can call beginFrame/endFrame

### 8. Implement Buffer Data Upload 🔴 HIGH PRIORITY

**Files**:
- `filament_vertex_buffer.cc`
- `filament_index_buffer.cc`

**Task**: Implement TypedArray to Filament buffer upload

**Example implementation**:
```cpp
void FilamentVertexBuffer::SetBufferAt(uint8_t buffer_index,
                                         v8::Local<v8::Value> data) {
  if (!buffer_ || !data->IsTypedArray()) {
    return;
  }

  v8::Local<v8::TypedArray> typed_array = data.As<v8::TypedArray>();
  v8::Local<v8::ArrayBuffer> array_buffer = typed_array->Buffer();

  size_t byte_length = typed_array->ByteLength();
  size_t byte_offset = typed_array->ByteOffset();

  void* data_ptr = static_cast<uint8_t*>(
      array_buffer->GetBackingStore()->Data()) + byte_offset;

  filament::VertexBuffer::BufferDescriptor descriptor(
      data_ptr, byte_length, nullptr);

  buffer_->setBufferAt(*engine_->GetEngine(), buffer_index, descriptor);
}
```

**Verify**:
- [ ] Can upload Float32Array to vertex buffer
- [ ] Can upload Uint16Array to index buffer
- [ ] Data is correctly transferred

### 9. Create JavaScript API Layer 🟡 MEDIUM PRIORITY

**Create files**:
- `electron/lib/browser/filament.ts`
- `electron/lib/browser/filament.d.ts`

**Example**:
```typescript
// filament.ts
import { EventEmitter } from 'events';

const binding = process._linkedBinding('electron_common_filament');

export class FilamentEngine extends EventEmitter {
  private _engine: any;

  constructor(options?: FilamentEngineOptions) {
    super();
    this._engine = binding.createFilamentEngine(options || {});
  }

  createRenderer(): FilamentRenderer {
    return new FilamentRenderer(this._engine.createRenderer());
  }

  // ... other methods
}

// Export all classes
export { FilamentRenderer, FilamentScene, FilamentView, FilamentCamera };
```

**Update**: `electron/lib/browser/api/exports/electron.ts`
```typescript
export {
  FilamentEngine,
  FilamentRenderer,
  FilamentScene,
  FilamentView,
  FilamentCamera,
} from '../filament';
```

**Verify**:
- [ ] Can import from 'electron'
- [ ] TypeScript types work
- [ ] API is intuitive

### 10. Create Hello Triangle Sample 🟡 MEDIUM PRIORITY

**File**: `samples/filament-hello-triangle/main.js`

**Goal**: Render a simple triangle to prove integration works

**Verify**:
- [ ] Window opens
- [ ] Triangle is visible
- [ ] Triangle rotates
- [ ] No errors in console

## Medium Term Tasks (Next 2-4 Weeks)

### 11. Implement Material System ⏳
- [ ] Material loading from buffer
- [ ] MaterialInstance creation
- [ ] Parameter setting

### 12. Implement Entity/Renderable System ⏳
- [ ] Entity creation
- [ ] Renderable component
- [ ] Geometry attachment

### 13. Add Resource Loaders ⏳
- [ ] Texture loader
- [ ] glTF loader
- [ ] Material compiler integration

### 14. Create Test Suite ⏳
- [ ] Unit tests for each wrapper
- [ ] Integration tests
- [ ] Memory leak tests

### 15. Write Documentation ⏳
- [ ] API reference
- [ ] Tutorials
- [ ] Examples

## Long Term Tasks (Next 1-3 Months)

### 16. Optimization ⏳
- [ ] Performance profiling
- [ ] Memory optimization
- [ ] Async resource loading

### 17. Advanced Features ⏳
- [ ] Post-processing
- [ ] Shadows
- [ ] IBL
- [ ] Animation

### 18. Polish ⏳
- [ ] Error handling
- [ ] Logging
- [ ] Developer tools

## Common Issues and Solutions

### Issue: Build fails with "Filament headers not found"
**Solution**: Make sure you copied headers to `electron/third_party/filament/include/`

### Issue: Linker errors about undefined Filament symbols
**Solution**:
1. Check that libraries are in `electron/third_party/filament/lib/`
2. Verify BUILD.gn has correct lib_dirs
3. Check library names match (libfilament.a vs filament.lib)

### Issue: "createFilamentEngine is not a function"
**Solution**:
1. Verify module is registered in filament_engine.cc
2. Check that BUILD.gn includes filament_bindings
3. Rebuild Electron

### Issue: Crash when creating engine
**Solution**:
1. Check backend is supported on your platform
2. Try 'default' backend
3. Enable validation mode for better error messages

### Issue: SwapChain creation fails
**Solution**: This is expected - implementation is incomplete. See task #7.

## Resources

- **Documentation**: See all `*.md` files in root directory
- **Filament Docs**: https://google.github.io/filament/
- **Electron Docs**: https://www.electronjs.org/docs
- **Filament Samples**: `filament/samples/` directory
- **Electron Native Modules**: `electron/shell/common/api/` directory

## Getting Help

1. **Check Documentation**: Read the integration plan and progress docs
2. **Review Code**: Look at existing wrapper implementations
3. **Filament Issues**: https://github.com/google/filament/issues
4. **Electron Issues**: https://github.com/electron/electron/issues

## Progress Tracking

Update `INTEGRATION_PROGRESS.md` after completing each task:
- Mark tasks as complete with ✅
- Add notes about any issues encountered
- Update percentage complete
- Document any deviations from the plan

## Success Criteria

You'll know you're making good progress when:
- [ ] Filament builds successfully
- [ ] Electron builds with Filament
- [ ] Basic test script runs
- [ ] Can create engine, renderer, scene, view, camera
- [ ] Can render to a window (after SwapChain implementation)
- [ ] Triangle sample works

## Final Notes

- **Take your time**: This is complex integration work
- **Test frequently**: Build and test after each major change
- **Document issues**: Update progress docs with any problems
- **Ask for help**: Don't hesitate to seek assistance
- **Follow patterns**: Use existing code as templates

Good luck! 🚀

---

**Created**: April 15, 2026
**For**: Next developer continuing integration
**Estimated Time to Complete Checklist**: 1-2 weeks
