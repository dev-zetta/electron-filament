# Filament + Electron Integration Review

**Date:** April 24, 2026
**Reviewer:** Kiro automated review

---

## Overall Assessment

~45% complete. The architecture is sound but there are **7 compilation-blocking bugs** and several missing pieces.

---

## 1. What's Working Well

### Build System
- `third_party/filament/BUILD.gn` correctly references pre-built static libraries from `filament/install/lib/x86_64/`
- Filament built with `-DCMAKE_POSITION_INDEPENDENT_CODE=ON` (required for linking into Electron)
- `filament_bindings` source_set has proper deps
- `electron_lib` depends on `//electron/third_party/filament:filament`
- Native binding registered in `node_bindings.cc` via `ELECTRON_COMMON_BINDINGS` macro

### Core Wrappers (correct, should compile)
| Wrapper | Status |
|---------|--------|
| `FilamentEngine` | ✅ Correct — uses `Engine::Builder`, proper backend parsing |
| `FilamentRenderer` | ✅ Correct — `beginFrame`/`render`/`endFrame`/`readPixels` |
| `FilamentScene` | ✅ Correct — `addEntity`/`remove` (skybox/IBL are stubs) |
| `FilamentView` | ✅ Correct — `setScene`/`setCamera`/`setViewport` |
| `FilamentCamera` | ✅ Correct — perspective/ortho/lookAt/exposure |
| `FilamentSwapChain` | ✅ Correct — wraps `filament::SwapChain*` |
| `FilamentMaterial` | ✅ Correct — `createInstance`/`getDefaultInstance` |
| `FilamentMaterialInstance` | ✅ Correct (but missing `setParameter` methods) |
| `FilamentVertexBuffer` | ✅ Correct — `setBufferAt` with proper copy semantics |
| `FilamentIndexBuffer` | ✅ Correct — `setBuffer` with proper copy semantics |
| `FilamentPlatformLinux` | ✅ Correct — X11 display sharing for GLX |

### JS API Layer
- `lib/browser/api/filament.ts` provides clean wrapper with validation and EventEmitter

---

## 2. Compilation-Blocking Bugs

### Bug 1: `filament_mesh.cc` — uses non-existent `filament::Mesh` class
- **File:** `filament_mesh.cc`, `filament_mesh.h`
- **Problem:** `filament::Mesh` does not exist in Filament's public API. There is no `<filament/Mesh.h>`.
- **Impact:** Will not compile.
- **Fix:** Remove these files entirely. Filament uses `RenderableManager::Builder` (already implemented in `FilamentEngine::BuildRenderable`).

### Bug 2: `filament_renderable_component.cc` — uses non-existent `filament::RenderableComponent`
- **File:** `filament_renderable_component.cc`, `filament_renderable_component.h`
- **Problem:** `filament::RenderableComponent` does not exist. Filament uses `RenderableManager` ECS.
- **Impact:** Will not compile.
- **Fix:** Remove these files. Renderable creation is handled by `FilamentEngine::BuildRenderable`.

### Bug 3: `filament_entity.cc` — includes non-existent header
- **File:** `filament_entity.cc` line 9
- **Problem:** `#include <filament/Entity.h>` — no such header. Entity lives in `<utils/Entity.h>`.
- **Impact:** Will not compile.
- **Fix:** Change to `#include <utils/Entity.h>`.

### Bug 4: `filament_renderable_component.cc` — calls non-existent method
- **Code:** `material_instance->GetMaterialInstance()`
- **Problem:** `FilamentMaterialInstance` exposes `GetInstance()`, not `GetMaterialInstance()`.
- **Impact:** Will not compile (moot since Bug 2 removes the file).

### Bug 5: `filament_mesh.cc` — calls non-existent method
- **Code:** `index_buffer->GetIndexBuffer()`
- **Problem:** `FilamentIndexBuffer` exposes `GetBuffer()`, not `GetIndexBuffer()`.
- **Impact:** Will not compile (moot since Bug 1 removes the file).

### Bug 6: `filament_transform_manager.cc` — uses non-existent math functions
- **Code:**
  ```cpp
  filament::math::translate(...)   // doesn't exist
  filament::math::rotate(...)      // doesn't exist
  filament::math::scale(...)       // doesn't exist
  ```
- **Fix:** Use `filament::math::mat4f::translation(...)` and construct rotation/scale matrices properly.

### Bug 7: `filament_transform_manager.cc` — incorrect matrix indexing
- **Code:** `transform[i] = matrix[i]` in a loop of 16
- **Problem:** `mat4f::operator[]` returns a column vector (`float4`), not a single float.
- **Fix:** Use `transform[i/4][i%4] = matrix[i]` or memcpy.

---

## 3. How Filament Compiles/Loads Shaders

### Stage 1: Built-in shaders (build time)
1. GLSL sources in `filament/shaders/src/` are **minified** via `glslminifier`
2. Minified shaders are **aggregated** into C++ resource blob via `resgen`
3. Produces `libshaders.a` — embedded shader text used as template fragments
4. These compose with user material definitions at material compilation time

### Stage 2: Material compilation
- `.mat` files → `matc` compiler → `.filamat` binary packages
- `.filamat` contains pre-compiled shader variants per backend (GLSL, SPIR-V, MSL)
- At runtime: `Material::Builder().package(data, size).build(engine)` deserializes
- `filabridge` + `filaflat` handle deserialization
- Backend driver compiles appropriate variant (e.g., GLSL → GPU program)

### In this integration:
- Build script enables `FILAMENT_BUILD_FILAMAT=ON` → `libfilamat.a` is built
- But `filamat` is **not linked** in `filament_core` — only `filament`, `filabridge`, `filaflat`
- Runtime material compilation is NOT available — users must pre-compile with `matc`
- `engine.createMaterial(buffer)` correctly loads pre-compiled `.filamat` packages
- `engine.getDefaultMaterial()` provides a built-in fallback material

---

## 4. Missing Pieces

### Critical (for basic rendering)
- [ ] Fix 7 compilation bugs above
- [ ] `filament_bindings` source_set needs to be a dep of `electron_lib` (or files in `filenames.gni`)
- [ ] `LightManager` wrapper — without lights, only unlit materials render
- [ ] `Texture` wrapper — needed for textured materials

### Important (usability)
- [ ] `MaterialInstance.setParameter()` methods — can't set colors/textures
- [ ] SwapChain resize handling
- [ ] TypeScript definitions incomplete (missing `createVertexBuffer`, `createIndexBuffer`, `getDefaultMaterial`, `buildRenderable`, `getTransformManager`, `createHeadlessSwapChain`)

### Nice to have
- [ ] Runtime material compilation (link `filamat`)
- [ ] glTF loading (link `gltfio`)
- [ ] `Skybox` / `IndirectLight` wrappers (Scene methods are stubs)

---

## 5. Fix Plan (ordered)

1. ~~Remove `filament_mesh.cc/h` and `filament_renderable_component.cc/h` (Bugs 1, 2, 4, 5)~~ ✅ DONE
2. ~~Update `BUILD.gn` to remove those files from sources~~ ✅ DONE
3. ~~Fix `filament_entity.cc` include (Bug 3)~~ ✅ DONE — changed to `<utils/Entity.h>`, fixed `INVALID` → default ctor, fixed `isValid()` → `!isNull()`
4. ~~Fix `filament_transform_manager.cc` math functions and matrix indexing (Bugs 6, 7)~~ ✅ DONE — used `mat4f::translation()`, `mat4f::scaling()`, `quatf::fromAxisAngle()`, proper 16-scalar constructor
5. ~~Add `filament_bindings` as dep of `electron_lib`~~ ✅ DONE — added `shell/common/api/filament:filament_bindings` to deps
6. ~~Add `MaterialInstance.setParameter()` methods~~ ✅ DONE — added `setFloatParameter`, `setFloat3Parameter`, `setFloat4Parameter`, `setIntParameter`, `setColor`
7. ~~Update TypeScript definitions~~ ✅ DONE — added all missing types and interfaces
