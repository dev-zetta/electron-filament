# Test Suites

Automated unit, lifecycle, material, backend, and GPU visual validation suites for **Electron 46 + Google Filament `v1.81.2`**.

- [Back to Root README](../README.md)
- [Documentation Index](../docs/README.md)
- [Samples & Tutorials](../samples/README.md)

---

## Primary Test Suites

| Test File | Coverage | Command |
| :--- | :--- | :--- |
| [test-filament-visual.js](test-filament-visual.js) | **5-pipeline GPU visual validation**: RGB vertex-interpolated triangle, multi-object 3D colored scene + animation delta, 7×5 PBR metallic/roughness sphere grid (Sun + SH IBL + ACES + FXAA), procedural `128×128` RGBA texture upload & live `BrowserWindow` capture, and runtime `matc` v81 shader compilation + PNG export | `./scripts/run-example.sh visual --screenshot-dir=./screenshots` |
| [test-filament-basic.js](test-filament-basic.js) | **20-test core regression suite**: API exports, OpenGL engine/feature levels, Renderer/Scene/View/Camera, zero-alloc TypedArray `lookAt`, `TransformManager` TRS, `BufferBuilder.interleave`, `MaterialSourceBuilder`, `.filamat` chunk & `MATERIAL_VERSION` validation, type-confusion guards, and reverse-dependency `engine.destroy()` teardown | `./scripts/run-example.sh test` |
| [test-material-load.js](test-material-load.js) | Precompiled `.filamat` (`MATERIAL_VERSION = 81`) package loading, `MaterialInstance` creation, and clean destruction | `./scripts/run-example.sh material` |

---

## Focused Diagnostic & Backend Tests

| Test File | Purpose |
| :--- | :--- |
| [test-filament-import.js](test-filament-import.js) | Minimal `require('electron').filament` module load smoke check |
| [test-filament-log.js](test-filament-log.js) | Verbose diagnostic logging of engine and resource initialization |
| [test-opengl.js](test-opengl.js) | Focused OpenGL 4.x backend initialization check |
| [test-vulkan.js](test-vulkan.js) | Opt-in Vulkan backend creation check (`FILAMENT_TEST_VULKAN=1`) |
| [test-vulkan-minimal.js](test-vulkan-minimal.js) | Minimal Vulkan driver smoke test |

---

## Running Directly with Custom Electron Binary

```bash
ELECTRON=./electron-chromium/src/out/Testing/electron

"$ELECTRON" --no-sandbox --ozone-platform=x11 ./tests/test-filament-basic.js
"$ELECTRON" --no-sandbox --ozone-platform=x11 ./tests/test-material-load.js
"$ELECTRON" --no-sandbox --ozone-platform=x11 ./tests/test-filament-visual.js --screenshot-dir=./screenshots
```
