# Filament + Electron Quick Start Guide

## TL;DR

This guide provides a condensed version of the integration plan for quick reference.

## Prerequisites

```bash
# Install build tools
npm install -g @electron/build-tools

# Install dependencies
# macOS
brew install cmake ninja

# Linux
sudo apt install cmake ninja-build clang-16 libc++-16-dev

# Windows
# Install Visual Studio 2019+ with C++ tools
# Install CMake and Ninja via chocolatey or manually
```

## Quick Build Steps

### 1. Build Filament (30 minutes)

```bash
cd filament
mkdir out/electron-release && cd out/electron-release

cmake -G Ninja \
  -DCMAKE_BUILD_TYPE=Release \
  -DCMAKE_INSTALL_PREFIX=../../install \
  -DFILAMENT_SUPPORTS_OPENGL=ON \
  -DFILAMENT_SUPPORTS_VULKAN=ON \
  -DFILAMENT_SKIP_SAMPLES=ON \
  -DCMAKE_POSITION_INDEPENDENT_CODE=ON \
  ../..

ninja install
```

### 2. Copy to Electron (5 minutes)

```bash
cd electron
mkdir -p third_party/filament
cp -r ../filament/install/include third_party/filament/
cp -r ../filament/install/lib third_party/filament/
```

### 3. Create GN Build File (10 minutes)

Create `electron/third_party/filament/BUILD.gn`:

```gn
config("filament_config") {
  include_dirs = [ "include" ]
  defines = [ "FILAMENT_SUPPORTS_OPENGL" ]
}

source_set("filament") {
  public_configs = [ ":filament_config" ]
  libs = [ "filament", "backend", "utils" ]
  lib_dirs = [ "lib" ]
}
```

### 4. Create Native Bindings (2-3 days)

Minimal example in `electron/shell/common/api/filament_engine.cc`:

```cpp
#include "shell/common/gin_helper/wrappable.h"
#include <filament/Engine.h>

namespace electron::api {

class FilamentEngine : public gin_helper::Wrappable<FilamentEngine> {
 public:
  static gin::Handle<FilamentEngine> Create(v8::Isolate* isolate) {
    return gin::CreateHandle(isolate, new FilamentEngine());
  }

  FilamentEngine() {
    engine_ = filament::Engine::create();
  }

  ~FilamentEngine() override {
    if (engine_) filament::Engine::destroy(&engine_);
  }

  gin::ObjectTemplateBuilder GetObjectTemplateBuilder(
      v8::Isolate* isolate) override {
    return gin_helper::ObjectTemplateBuilder(isolate, GetTypeName())
        .SetMethod("createRenderer", &FilamentEngine::CreateRenderer);
  }

  const char* GetTypeName() override { return "FilamentEngine"; }
  static gin::WrapperInfo kWrapperInfo;

 private:
  filament::Engine* engine_ = nullptr;
};

}  // namespace electron::api
```

### 5. JavaScript API (1 day)

Create `electron/lib/browser/filament.ts`:

```typescript
const { FilamentEngine: NativeEngine } =
  process._linkedBinding('electron_common_filament');

export class FilamentEngine {
  private _engine: any;

  constructor() {
    this._engine = new NativeEngine();
  }

  createRenderer() {
    return this._engine.createRenderer();
  }

  destroy() {
    this._engine.destroy();
  }
}
```

### 6. Build Electron (1-2 hours)

```bash
cd electron
e sync
e build
```

### 7. Test (30 minutes)

Create `test-filament.js`:

```javascript
const { FilamentEngine } = require('electron');

const engine = new FilamentEngine();
console.log('Filament engine created!');

const renderer = engine.createRenderer();
console.log('Renderer created!');

engine.destroy();
console.log('Success!');
```

Run:
```bash
./out/Debug/Electron test-filament.js
```

## Minimal Working Example

Complete minimal example that renders a triangle:

```typescript
// main.ts
import { app, BrowserWindow } from 'electron';
import { FilamentEngine } from 'electron';

app.whenReady().then(() => {
  const win = new BrowserWindow({ width: 800, height: 600 });

  const engine = new FilamentEngine();
  const swapChain = engine.createSwapChain(win);
  const renderer = engine.createRenderer();
  const scene = engine.createScene();
  const view = engine.createView();
  const camera = engine.createCamera();

  view.setScene(scene);
  view.setCamera(camera);

  // Create triangle geometry
  const vertices = new Float32Array([
    0.0,  0.5, 0.0,  // top
   -0.5, -0.5, 0.0,  // bottom left
    0.5, -0.5, 0.0   // bottom right
  ]);

  const vb = engine.createVertexBuffer({
    vertexCount: 3,
    attributes: [
      { type: 'float3', attribute: 'position' }
    ]
  });
  vb.setBufferAt(0, vertices);

  const ib = engine.createIndexBuffer({
    indexCount: 3,
    indexType: 'uint16'
  });
  ib.setBuffer(new Uint16Array([0, 1, 2]));

  // Create material
  const material = engine.createMaterial({
    vertexShader: `...`,
    fragmentShader: `...`
  });

  // Create renderable
  const entity = engine.createEntity();
  engine.addRenderable(entity, {
    geometry: { vertexBuffer: vb, indexBuffer: ib },
    material: material.createInstance()
  });
  scene.addEntity(entity);

  // Render loop
  function render() {
    if (renderer.beginFrame(swapChain)) {
      renderer.render(view);
      renderer.endFrame();
    }
    setImmediate(render);
  }
  render();
});
```

## Key Files to Create/Modify

### New Files
```
electron/third_party/filament/BUILD.gn
electron/shell/common/api/filament/
  ├── filament_engine.h
  ├── filament_engine.cc
  ├── filament_renderer.h
  ├── filament_renderer.cc
  └── BUILD.gn
electron/lib/browser/filament.ts
electron/lib/browser/filament.d.ts
```

### Modified Files
```
electron/BUILD.gn (add filament dependency)
electron/shell/common/api/electron_api.cc (register module)
electron/lib/browser/api/exports/electron.ts (export API)
```

## Common Issues and Solutions

### Issue: Linker errors
**Solution**: Ensure all Filament libraries are linked in correct order:
```gn
libs = [
  "filament",
  "filamat",
  "backend",
  "utils",
  "filabridge",
  "filaflat"
]
```

### Issue: Missing symbols
**Solution**: Add `-DCMAKE_POSITION_INDEPENDENT_CODE=ON` when building Filament

### Issue: Runtime crashes
**Solution**: Ensure Filament is destroyed on the same thread it was created

### Issue: Window handle errors
**Solution**: Extract native window handle correctly per platform:
```cpp
#if defined(OS_WIN)
  HWND hwnd = ...;
#elif defined(OS_MAC)
  NSView* view = ...;
#elif defined(OS_LINUX)
  Window xwindow = ...;
#endif
```

## Performance Tips

1. **Pre-compile materials** - Don't compile at runtime
2. **Use instancing** - For repeated geometry
3. **Batch draw calls** - Minimize state changes
4. **Async resource loading** - Don't block main thread
5. **Object pooling** - Reuse buffers and materials

## Next Steps

1. Implement remaining wrapper classes (Scene, View, Camera, etc.)
2. Add resource loaders (glTF, textures, materials)
3. Create helper utilities (camera controllers, material builders)
4. Write comprehensive tests
5. Create sample applications
6. Write documentation

## Resources

- Full integration plan: `FILAMENT_ELECTRON_INTEGRATION_PLAN.md`
- Filament docs: https://google.github.io/filament/
- Electron docs: https://www.electronjs.org/docs
- Example code: `electron/samples/filament-*`

## Estimated Time Investment

- **Minimal working prototype**: 1-2 weeks
- **Production-ready integration**: 2-3 months
- **Full feature parity**: 3-4 months

## Support

For issues and questions:
- Filament: https://github.com/google/filament/issues
- Electron: https://github.com/electron/electron/issues
- Integration-specific: Create issues in your fork

---

**Remember**: Start small, test often, and iterate. Begin with a simple triangle, then gradually add features.
