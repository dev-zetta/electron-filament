# Samples, Demos & Tutorials

Interactive `BrowserWindow` 3D demos, step-by-step tutorials, and Filament SDL ports built on `require('electron').filament`.

- [Back to Root README](../README.md)
- [Documentation Index](../docs/README.md)
- [Test Suites](../tests/README.md)

---

## Featured Interactive Demos

Run any demo via [`../scripts/run-example.sh`](../scripts/run-example.sh):

| Demo | Description | Quick Command |
| :--- | :--- | :--- |
| [filament-studio/main.js](filament-studio/main.js) | **Flagship Native PBR Studio**: OpenGL/Vulkan switching, Hero Gallery / Solar Orrery / 7×5 PBR Matrix, `.obj` & `.glb` model loader, live `matc` `.mat` shader hot-reload, dynamic `setImage()` procedural textures, 9-band SH IBL + point/sun lights, persp/ortho camera, and PNG export | `./scripts/run-example.sh studio` |
| [example-filament-pbr.js](example-filament-pbr.js) | 7×5 physically-based sphere showcase with orbiting camera, directional Sun, 9-band SH IBL, skybox, ACES tone mapping, and FXAA (`1280×720`) | `./scripts/run-example.sh pbr` |
| [example-filament-scene.js](example-filament-scene.js) | Multi-object colored 3D scene with orbiting camera and ground plane (`1024×768`) | `./scripts/run-example.sh scene` |
| [example-filament-cube.js](example-filament-cube.js) | Smoothly rotating 3D cube rendered to an offscreen `FilamentRenderSurface` and streamed to `<canvas>` (`800×600`) | `./scripts/run-example.sh cube` |
| [example-filament-triangle.js](example-filament-triangle.js) | Minimal offscreen `RenderTarget` triangle streamed via binary IPC (`640×480`) | `./scripts/run-example.sh triangle` |
| [example-filament-offscreen.js](example-filament-offscreen.js) | Headless `SwapChain` offscreen framebuffer readback with live FPS HUD | `./scripts/run-example.sh offscreen` |

---

## Step-by-Step Tutorials ([`samples/tutorials/`](tutorials/README.md))

Progressive learning track from first triangle to full scene graph and interactive camera controls:

1. [01-hello-triangle.js](tutorials/01-hello-triangle.js) — Minimal vertex/index buffer & render loop (`./scripts/run-example.sh 1`)
2. [02-hello-pbr.js](tutorials/02-hello-pbr.js) — Physically-based materials and directional lighting (`./scripts/run-example.sh 2`)
3. [03-textured-quad.js](tutorials/03-textured-quad.js) — Procedural 2D texture generation & UV mapping (`./scripts/run-example.sh 3`)
4. [04-multiple-objects.js](tutorials/04-multiple-objects.js) — Multi-mesh instancing with procedural geometry helpers (`./scripts/run-example.sh 4`)
5. [05-scene-graph.js](tutorials/05-scene-graph.js) — Hierarchical parent-child transforms (`./scripts/run-example.sh 5`)
6. [06-camera-controls.js](tutorials/06-camera-controls.js) — Interactive orbit/zoom camera controls (`./scripts/run-example.sh 6`)
7. [07-performance-test.js](tutorials/07-performance-test.js) — Multi-entity stress & FPS benchmark (`./scripts/run-example.sh 7`)
8. [08-api-test-suite.js](tutorials/08-api-test-suite.js) — Visual HTML dashboard exercising geometry, buffers, and entities (`./scripts/run-example.sh 8`)

---

## Filament SDL Sample Ports ([`samples/sdl/`](sdl/README.md))

Direct ports of upstream Google Filament's classic C++ SDL samples to Electron JavaScript:

- [hellotriangle.js](sdl/hellotriangle.js) — Per-vertex RGB `bakedColor.filamat` rotating triangle
- [hellopbr.js](sdl/hellopbr.js) — Lit PBR rendering with `lit_opaque.filamat`
- [texturedquad.js](sdl/texturedquad.js) — Textured quad using `bakedTexture.filamat`

---

## Additional API Exploration Samples

- [sample-filament-app.js](sample-filament-app.js) — Basic `BrowserWindow` + `FilamentEngine` lifecycle template
- [sample-minimal-cube.js](sample-minimal-cube.js) — Minimal cube geometry setup
- [sample-proper-cube.js](sample-proper-cube.js) — Indexed 3D cube with camera projection
- [sample-working-cube.js](sample-working-cube.js) — Complete cube setup with status overlay
- [sample-rotating-cube.js](sample-rotating-cube.js) — Animated rotation via `TransformManager`
- [sample-with-material.js](sample-with-material.js) — Loading `.filamat` packages and creating `MaterialInstance`s
- [sample-rendering-cube.js](sample-rendering-cube.js) — Full renderable builder walkthrough
- [sample-complete-rendering.js](sample-complete-rendering.js) — End-to-end rendering pipeline example
- [sample-advanced-features.js](sample-advanced-features.js) — Geometry helpers, `EntityManager`, and material templates
