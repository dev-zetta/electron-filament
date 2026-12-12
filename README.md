# Electron + Google Filament (`v1.81.2`) Native 3D Integration

[![CI](https://github.com/dev-zetta/electron-filament/actions/workflows/ci.yml/badge.svg)](.github/workflows/ci.yml)
[![Release](https://github.com/dev-zetta/electron-filament/actions/workflows/release.yml/badge.svg)](.github/workflows/release.yml)
[![Electron](https://img.shields.io/badge/Electron-46--x--y%20(Chromium%20160)-47848F?logo=electron)](bindings/electron)
[![Filament](https://img.shields.io/badge/Google%20Filament-v1.81.2-4285F4?logo=google)](bindings/filament/build-for-electron.sh)
[![Node.js](https://img.shields.io/badge/Node.js-v26.15.0%20%7C%20V8%2016.0-339933?logo=nodedotjs)](bindings/electron/lib/browser/api/filament.ts)
[![Tests](https://img.shields.io/badge/Visual%20%26%20Unit%20Tests-26%2F26%20Passing-brightgreen)](tests/README.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Native C++20 (`gin_helper`) integration of **[Google's Filament](https://github.com/google/filament) physically-based real-time 3D rendering engine (`v1.81.2`)** directly inside **[Electron](https://github.com/electron/electron) (`46-x-y`, Chromium `160.0.8195.20`, Node.js `v26.15.0`, V8 `16.0.141.13`)**.

Exposes `require('electron').filament` with native C++ wrappers, TypeScript definitions, runtime `matc` shader compilation (`MATERIAL_VERSION = 81`), zero-copy V8-Sandbox-compliant `BackingStore` pixel readback, and offscreen/windowed GPU rendering across OpenGL, Vulkan, and Metal backends.

---

## Flagship Applications & Demos

| [Filament PBR Studio (`samples/filament-studio/`)](samples/filament-studio/main.js) | [Blockbench — Filament PBR Edition (`demos/`)](demos/README.md) |
| :---: | :---: |
| ![Filament PBR Studio](docs/images/demo_filament_studio.png) | ![Blockbench Filament PBR Viewport](docs/images/demo_blockbench_filament.png) |
| **Pure Native `require('electron').filament` Studio (`145+ FPS`, Zero WebGL)**<br/>OpenGL 4.6 & Vulkan 1.3 switching · Live `matc` v81 `.mat` shader hot-reload · `.obj` & `.glb` loader · Dynamic `setImage()` textures · 9-band SH IBL · `0-Copy` HW `SwapChain` & Pipelined Ring-Buffer `<canvas>`<br/>`./scripts/run-example.sh studio` | **[JannisX11/blockbench](https://github.com/JannisX11/blockbench) (`v5.2.4`) on Electron 46 + Filament (`119+ FPS`)**<br/>Drop-in Electron 46 runtime swap + live **Native Filament PBR Viewport** syncing Blockbench Outliner meshes, UVs, pixel-art `SRGB8_A8` textures, camera, IBL presets, clearcoat PBR & PNG export<br/>`./scripts/run-blockbench.sh --open-filament` |

---

## Visual Test Suite Showcase (GPU-Rendered & Pixel-Verified)

All screenshots below are rendered and pixel-verified by [`tests/test-filament-visual.js`](tests/test-filament-visual.js) on `Electron 46` + `Filament v1.81.2`:

| RGB Vertex-Colored Triangle | Multi-Object 3D Scene & TRS Animation |
| :---: | :---: |
| ![RGB Triangle](docs/images/visual_1_rgb_triangle.png) | ![3D Colored Scene](docs/images/visual_2_colored_3d_scene.png) |
| **7×5 PBR Spheres · Sun + SH IBL + ACES + FXAA** | **Live `BrowserWindow` `<canvas>` + HTML HUD** |
| ![7x5 PBR Spheres](docs/images/visual_3_pbr_spheres_ibl.png) | ![Live BrowserWindow](docs/images/visual_5_browserwindow_live.png) |

---

## Architecture

```
┌──────────────────────────────────────────────────────────┐
│  JavaScript / TypeScript API  (require('electron').filament) │
│  Engine, Geometry, MaterialSourceBuilder, MaterialCompiler│
├──────────────────────────────────────────────────────────┤
│  Electron C++20 Native Bindings (gin_helper::Wrappable)  │
│  shell/common/api/filament/filament_*.{h,cc}             │
│  • V8 Sandbox zero-copy BackingStore readback            │
│  • Type-tagged wrapper validation & deterministic teardown│
│  • Filaflat .filamat chunk & MATERIAL_VERSION validation │
├──────────────────────────────────────────────────────────┤
│  Google Filament v1.81.2 Static Archives (std::__Cr ABI) │
│  filament, backend, filabridge, filaflat, utils, ibl...  │
├──────────────────────────────────────────────────────────┤
│  GPU Backends: OpenGL 4.6 / Vulkan 1.3 / Metal           │
└──────────────────────────────────────────────────────────┘
```

---

## Repository Structure

| Directory | Contents | Index / Entry Point |
| :--- | :--- | :--- |
| [`bindings/`](bindings/) | 14 C++20 `gin_helper` wrapper classes, GN build configs, TypeScript API & `.d.ts` typings, and Filament Chromium-ABI build script | [`bindings/electron/shell/common/api/filament/`](bindings/electron/shell/common/api/filament/) |
| [`patches/`](patches/) | Reproducible `git am` patch series for Electron `46-x-y` and Filament `v1.81.2` | [`patches/electron-46-filament.patch`](patches/electron-46-filament.patch) |
| [`tests/`](tests/README.md) | 5-scene GPU visual test runner + 20-test API/lifecycle regression suite + material & backend checks | [`tests/README.md`](tests/README.md) |
| [`samples/`](samples/README.md) | Flagship **[Filament PBR Studio](samples/filament-studio/main.js)** (`studio`), interactive `BrowserWindow` 3D demos (`pbr`, `scene`, `cube`, `triangle`), 8 progressive tutorials, and SDL ports | [`samples/README.md`](samples/README.md) |
| [`demos/`](demos/README.md) | Real-world open-source Electron 3D app integrations — **[Blockbench Filament PBR Edition](demos/README.md)** ([`scripts/run-blockbench.sh`](scripts/run-blockbench.sh)) | [`demos/README.md`](demos/README.md) |
| [`materials/`](materials/) | Precompiled `MATERIAL_VERSION = 81` `.filamat` shader packages and `.mat` sources | [`materials/lit_opaque.mat`](materials/lit_opaque.mat) |
| [`scripts/`](scripts/README.md) | Patch installer, incremental build scripts (pinned Ninja `1.12.1`), release packager, and sample runner | [`scripts/README.md`](scripts/README.md) |
| [`docker/`](docker/README.md) | Multi-stage [`Dockerfile`](Dockerfile) (`patch-verifier`, `filament-sdk`, `electron-builder`) & container build entrypoint | [`docker/README.md`](docker/README.md) |
| [`.github/workflows/`](.github/workflows/) | Automated CI patch/link verification ([`ci.yml`](.github/workflows/ci.yml)) & versioned GitHub Releases ([`release.yml`](.github/workflows/release.yml)) | [`.github/workflows/release.yml`](.github/workflows/release.yml) |
| [`docs/`](docs/README.md) | Master architecture plan, JS/TS API reference, build guides, visual assets, and milestone archive | [`docs/README.md`](docs/README.md) |

```
electron-filament/
├── bindings/
│   ├── electron/
│   │   ├── lib/browser/api/             # TypeScript API, .d.ts typings, geometry & matc builders
│   │   ├── shell/common/api/filament/   # C++20 gin_helper wrapper classes + BUILD.gn
│   │   └── third_party/filament/        # GN static-library linkage config
│   └── filament/
│       └── build-for-electron.sh        # Chromium clang++ / libc++ (std::__Cr) build script
├── demos/                               # Real-world Electron 3D app integrations (Blockbench PBR fork)
├── docs/                                # Architecture, API docs, build guides & showcase images
├── materials/                           # Precompiled MATERIAL_VERSION 81 .filamat packages
├── patches/                             # Reproducible upstream git-am patch series
├── samples/                             # Interactive 3D demos, tutorials/ (01-08), and sdl/ ports
├── scripts/                             # Build, patch, verification & runner shell scripts
├── tests/                               # Visual GPU rendering & unit regression test suites
├── AGENTS.md                            # Developer & AI agent build/storage rules
└── LICENSE                              # MIT License
```

---

## Native C++ Wrapper Coverage

All native wrappers live in [`bindings/electron/shell/common/api/filament/`](bindings/electron/shell/common/api/filament/):

| Wrapper Class | Source | Capabilities |
| :--- | :--- | :--- |
| `FilamentEngine` | [`filament_engine.cc`](bindings/electron/shell/common/api/filament/filament_engine.cc) | Backend & feature-level selection, resource factories, zero-copy X11 child-window `createChildWindowSwapChain`, `.filamat` chunk/version validation, renderable/light builders, leak-free IBL/Skybox hot-swap, deterministic reverse-dependency shutdown |
| `FilamentRenderer` | [`filament_renderer.cc`](bindings/electron/shell/common/api/filament/filament_renderer.cc) | `beginFrame`, `render`, `renderStandaloneView`, `endFrame`, `setClearOptions`, zero-copy V8-Sandbox & zero-alloc ring-buffer `readPixels` / `readPixelsFromRenderTarget` |
| `FilamentRenderSurface` | [`filament_render_surface.cc`](bindings/electron/shell/common/api/filament/filament_render_surface.cc) | Offscreen `RenderTarget` (RGBA8 color + DEPTH24 + headless `SwapChain`) with live `resize` propagation to bound `FilamentView`s and optional Chromium `SharedImage` |
| `FilamentScene` | [`filament_scene.cc`](bindings/electron/shell/common/api/filament/filament_scene.cc) | `addEntity`, `removeEntity`, `setSkybox`, `setIndirectLight` |
| `FilamentView` | [`filament_view.cc`](bindings/electron/shell/common/api/filament/filament_view.cc) | `setScene`, `setCamera`, `setViewport`, `setPostProcessingEnabled`, `setRenderTarget` |
| `FilamentCamera` | [`filament_camera.cc`](bindings/electron/shell/common/api/filament/filament_camera.cc) | Perspective & orthographic projection, zero-allocation `Float32Array`/`Array` `lookAt`, physical `setExposure` |
| `FilamentMaterial` | [`filament_material.cc`](bindings/electron/shell/common/api/filament/filament_material.cc) | Material lifecycle, `createInstance`, `getDefaultInstance`, `getName`, automatic child-instance cleanup |
| `FilamentMaterialInstance` | [`filament_material_instance.cc`](bindings/electron/shell/common/api/filament/filament_material_instance.cc) | `setFloatParameter`, `setFloat3Parameter`, `setFloat4Parameter`, `setIntParameter`, `setColor`, `setTextureParameter` |
| `FilamentVertexBuffer` | [`filament_vertex_buffer.cc`](bindings/electron/shell/common/api/filament/filament_vertex_buffer.cc) | Multi-attribute interleaved/planar vertex layouts + async-safe `setBufferAt` staging |
| `FilamentIndexBuffer` | [`filament_index_buffer.cc`](bindings/electron/shell/common/api/filament/filament_index_buffer.cc) | `uint16` / `uint32` index buffers + async-safe `setBuffer` staging |
| `FilamentTexture` | [`filament_texture.cc`](bindings/electron/shell/common/api/filament/filament_texture.cc) | 2D & cubemap textures (`RGBA8`, `SRGB8_A8`, `RGB8`, `R11F_G11F_B10F`, `RGBA16F`, `RGBA32F`) + dynamic `setImage(level, data)` |
| `FilamentTransformManager` | [`filament_transform_manager.cc`](bindings/electron/shell/common/api/filament/filament_transform_manager.cc) | `setTransform` (4×4 `mat4f`), `getTransform`, non-clobbering TRS `setPosition` / `setRotation` / `setScale` |
| `FilamentSwapChain` | [`filament_swapchain.cc`](bindings/electron/shell/common/api/filament/filament_swapchain.cc) | Native window `AcceleratedWidget`, zero-copy X11 child subwindow (`setBounds`, `setVisible`), and headless pbuffer swap chains |
| `FilamentEntity` | [`filament_entity.cc`](bindings/electron/shell/common/api/filament/filament_entity.cc) | Entity ID wrapper |

---

## Quick Usage Example

```javascript
const fs = require('fs');
const path = require('path');
const { app, filament } = require('electron');

app.whenReady().then(() => {
  const W = 960, H = 540;
  const engine = filament.createEngine({ backend: 'opengl', featureLevel: 1 });
  const surface = engine.createRenderSurface(W, H);
  const renderer = engine.createRenderer();
  const scene = engine.createScene();
  const view = engine.createView();
  const camera = engine.createCamera();

  view.setRenderTarget(surface);
  view.setScene(scene);
  view.setCamera(camera);
  view.setViewport(0, 0, W, H);
  camera.setProjection(45, W / H, 0.1, 100);
  camera.lookAt([0, 1.5, 5], [0, 0, 0], [0, 1, 0]);

  const mat = engine.createMaterial(
    fs.readFileSync(path.join(__dirname, 'materials', 'lit_opaque.filamat'))
  );
  const matInst = mat.createInstance();
  matInst.setFloat3Parameter('baseColor', [0.95, 0.76, 0.30]);
  matInst.setFloatParameter('metallic', 0.9);
  matInst.setFloatParameter('roughness', 0.15);

  const sun = engine.createLight({
    type: 'sun',
    color: [1.0, 0.96, 0.9],
    intensity: 110000,
    direction: [-0.5, -0.8, -0.7],
  });
  scene.addEntity(sun);

  engine.destroy();
  app.quit();
});
```

---

## Building from Upstream Sources

See [`docs/QUICK_BUILD_GUIDE.md`](docs/QUICK_BUILD_GUIDE.md) and [`scripts/README.md`](scripts/README.md) for full details.

```bash
# 1. Check prerequisites
./scripts/check-prerequisites.sh

# 2. Clone Filament v1.81.2 & fetch Chromium + Electron 46-x-y
git clone --branch v1.81.2 --depth 1 https://github.com/google/filament.git ./filament
./scripts/setup-electron-build.sh

# 3. Apply the Filament and Electron integration patches
./scripts/apply-patches.sh

# 4. Build Filament static SDK (std::__Cr ABI) + incremental Electron binary & run smoke tests
./scripts/execute-build.sh
```

---

## Docker Builds & Releasing New Versions

See [`docker/README.md`](docker/README.md) for all container targets:

```bash
# 1. Fast (<60s) upstream patch & bindings/ zero-drift verification
docker build --target patch-verifier -t electron-filament:verify .

# 2. Build standalone Filament v1.81.2 static SDK + matc v81 + .filamat materials
docker build --target filament-sdk -t electron-filament:filament-sdk .

# 3. Full Chromium 160 + Electron 46 + Filament Linux x64 release build (mount >=150 GB volume)
docker build --target electron-builder -t electron-filament:builder .
docker run --rm -it -e RELEASE_TAG=v0.1.0 -v "$(pwd):/workspace" electron-filament:builder
```

### Publishing a New Release
- **Via Git Tag (GitHub Actions)**: Pushing a semantic version tag (`git tag v0.1.0 && git push origin v0.1.0`) triggers [`.github/workflows/release.yml`](.github/workflows/release.yml), which builds the patched Filament `v1.81.2` SDK and `MATERIAL_VERSION = 81` shader bundles in Docker, computes `SHA256SUMS.txt`, and publishes a GitHub Release automatically.
- **Attaching Local / Self-Hosted Full Electron Binaries**: Run [`./scripts/package-release.sh --upload v0.1.0`](scripts/package-release.sh) to package and upload the stripped `electron-filament-v0.1.0-linux-x64` runtime archive directly to the release.

---

## Running Visual Tests & 3D Samples

See [`tests/README.md`](tests/README.md) and [`samples/README.md`](samples/README.md) for all suites and demos:

```bash
# 1. 21-test unit, lifecycle, child-window SwapChain & error-handling regression suite
./scripts/run-example.sh test

# 2. .filamat v81 material loading verification
./scripts/run-example.sh material

# 3. 5-pipeline GPU visual validation & PNG screenshot suite
./scripts/run-example.sh visual --screenshot-dir=./screenshots

# 4. Flagship Native PBR Studio & Blockbench Filament PBR Edition
./scripts/run-example.sh studio
./scripts/run-blockbench.sh --open-filament

# 5. Interactive BrowserWindow 3D demos & tutorials (1..8)
./scripts/run-example.sh pbr
./scripts/run-example.sh scene
./scripts/run-example.sh cube
./scripts/run-example.sh 1
```

---

## Documentation

Browse the full documentation hub in **[`docs/README.md`](docs/README.md)**:
- [API Reference (`docs/FILAMENT_API_DOCUMENTATION.md`)](docs/FILAMENT_API_DOCUMENTATION.md)
- [JavaScript & TypeScript Helpers (`docs/JAVASCRIPT_API_GUIDE.md`)](docs/JAVASCRIPT_API_GUIDE.md)
- [Entity & Transform Guide (`docs/ENTITY_SYSTEM_GUIDE.md`)](docs/ENTITY_SYSTEM_GUIDE.md)
- [Master Integration Plan (`docs/FILAMENT_ELECTRON_INTEGRATION_PLAN.md`)](docs/FILAMENT_ELECTRON_INTEGRATION_PLAN.md)
- [Project Audit (`docs/PROJECT_AUDIT.md`)](docs/PROJECT_AUDIT.md)

---

## License

Released under the [MIT License](LICENSE). Google Filament is licensed under the Apache License 2.0, and Electron is licensed under the MIT License.
