# Real-World Application Demos (`demos/`)

This directory hosts external open-source Electron 3D applications adapted to run natively on **Electron 46 + Google Filament `v1.81.2`**.

- [Back to Root README](../README.md)
- [Flagship Native Studio (`samples/filament-studio/`)](../samples/filament-studio/main.js)
- [Samples & Tutorials Index (`samples/README.md`)](../samples/README.md)

---

## Blockbench — Native Filament PBR Edition

![Blockbench Native Filament PBR Viewport](../docs/images/demo_blockbench_filament.png)

A fork of **[JannisX11/blockbench](https://github.com/JannisX11/blockbench)** (`v5.2.4`, GPL-3.0, gitignored under `demos/blockbench/` to keep upstream GPL-3.0 sources separate from this MIT repository) running directly on our `Electron 46 + Filament v1.81.2` runtime with an integrated **Native Filament PBR Viewport** (`View → Filament PBR Viewport`).

### Key Capabilities
- **Drop-In Electron 46 Compatibility**: Runs full Blockbench `v5.2.4` out of the box on the custom `Electron 46` (`Chromium 160` / `Node v26` / `V8 16.0`) binary.
- **Live Outliner & Texture Sync**: Extracts world-space geometry, normals, UVs, multi-face materials, and pixel-art-upscaled `SRGB8_A8` textures from `Outliner.elements` and streams them to native `FilamentVertexBuffer`, `FilamentIndexBuffer`, `FilamentTexture`, and `FilamentMaterialInstance` wrappers.
- **High-Throughput Presentation (`119+ FPS` at `1244×720`)**:
  - **Pipelined Canvas Mode**: 4-slot reusable `Uint8Array` ring buffer + 3-in-flight PBO readback + IPC backpressure (`0` per-frame V8 `BackingStore` allocations) with seamless `RenderSurface.resize()` rebind across window maximize/unmaximize.
  - **Hardware Child-Window `SwapChain` (`0-Copy` Mode)**: Direct X11 child-window `glXSwapBuffers` presentation via `engine.createChildWindowSwapChain()`.
- **Full PBR & Environment Controls**: Custom `matc` v81 `lit_pbr_textured.filamat` (`metallic`, `roughness`, `reflectance`, `clearCoat`, `clearCoatRoughness`), 4 9-band SH IBL + Skybox presets (`Studio Neutral`, `Golden Sunset`, `Industrial Cool`, `Cyber Neon`), physical camera exposure (`EV`), live Blockbench camera mirroring or independent mouse orbit/zoom, turntable animation, one-click **+ Load Showcase Model**, and native PNG render export.

### Quick Launch

```bash
# Launch Blockbench on Electron 46 + Filament
./scripts/run-blockbench.sh

# Launch directly into the Native Filament PBR Viewport with the showcase robot model
./scripts/run-blockbench.sh --open-filament

# Rebuild Blockbench's esbuild bundle before launching
./scripts/run-blockbench.sh --rebuild --open-filament
```
