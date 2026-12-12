# Documentation Index

Welcome to the **Electron + Google Filament (`v1.81.2`)** documentation hub.

- [Back to Root README](../README.md)
- [AI Agent & Contributor Guidelines (`AGENTS.md`)](../AGENTS.md)
- [Tests Index (`tests/README.md`)](../tests/README.md)
- [Samples & Tutorials Index (`samples/README.md`)](../samples/README.md)
- [Build & Utility Scripts (`scripts/README.md`)](../scripts/README.md)
- [Docker Build & Release Targets (`docker/README.md`)](../docker/README.md)

---

## Core Architecture & Design

| Document | Description |
| :--- | :--- |
| [FILAMENT_ELECTRON_INTEGRATION_PLAN.md](FILAMENT_ELECTRON_INTEGRATION_PLAN.md) | Master 7-phase architecture and engineering plan for integrating Filament into Electron |
| [FILAMENT_INTEGRATION_APPROACH.md](FILAMENT_INTEGRATION_APPROACH.md) | Reference-based static linking strategy and `std::__Cr` Chromium `libc++` ABI design |
| [PROPER_INTEGRATION_DESIGN.md](PROPER_INTEGRATION_DESIGN.md) | `gin_helper::Wrappable` C++20 native binding design, lifetime state, and window surface model |
| [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) | Detailed engineering breakdown across build system, bindings, JS API, and testing |
| [PROJECT_AUDIT.md](PROJECT_AUDIT.md) | Verified codebase audit, security hardening, and repository layout notes |

---

## API & Developer Guides

| Document | Description |
| :--- | :--- |
| [FILAMENT_API_DOCUMENTATION.md](FILAMENT_API_DOCUMENTATION.md) | Complete JavaScript & TypeScript API reference for `require('electron').filament` |
| [JAVASCRIPT_API_GUIDE.md](JAVASCRIPT_API_GUIDE.md) | High-level TypeScript helpers: geometry generators, `MaterialSourceBuilder`, `MaterialCompiler`, `BufferBuilder` |
| [ENTITY_SYSTEM_GUIDE.md](ENTITY_SYSTEM_GUIDE.md) | Entity management, `TransformManager` TRS transforms, lights, and renderable construction |

---

## Build & Onboarding Guides

| Document | Description |
| :--- | :--- |
| [QUICK_START.md](QUICK_START.md) | Fast-path setup for running prebuilt tests and 3D examples |
| [INTEGRATION_QUICK_START.md](INTEGRATION_QUICK_START.md) | Quick command reference for patching, building, and verifying Electron + Filament |
| [QUICK_BUILD_GUIDE.md](QUICK_BUILD_GUIDE.md) | Step-by-step Chromium + Electron 46 + Filament `v1.81.2` build walkthrough |
| [README_BUILD.md](README_BUILD.md) | Detailed GN/Ninja and CMake toolchain configuration reference |
| [README_INTEGRATION.md](README_INTEGRATION.md) | Deep dive into `third_party/filament/BUILD.gn` and `shell/common/api/filament/BUILD.gn` |
| [INTEGRATION_SUMMARY.md](INTEGRATION_SUMMARY.md) | High-level overview of components, platform support, and build targets |
| [NEXT_STEPS_CHECKLIST.md](NEXT_STEPS_CHECKLIST.md) | Future roadmap items (glTF loader, multi-window compositor Zero-Copy SharedImage, WebGPU parity) |

---

## Visual Showcase Assets

- [visual_1_rgb_triangle.png](images/visual_1_rgb_triangle.png) — Per-vertex RGB-interpolated unlit triangle (`800×600`)
- [visual_2_colored_3d_scene.png](images/visual_2_colored_3d_scene.png) — Multi-object 3D colored scene & TRS animation (`800×600`)
- [visual_3_pbr_spheres_ibl.png](images/visual_3_pbr_spheres_ibl.png) — 7×5 PBR metallic/roughness spheres with Sun, SH IBL, ACES tone mapping & FXAA (`960×540`)
- [visual_4_textured_quad.png](images/visual_4_textured_quad.png) — Procedural `128×128` RGBA texture upload & UV sampling (`800×600`)
- [visual_5_browserwindow_live.png](images/visual_5_browserwindow_live.png) — Live `BrowserWindow` capture with HTML HUD + `<canvas>` binary IPC

---

## Historical Milestones & Session Archive

Historical build logs and milestone notes are preserved in [`docs/archive/`](archive/):

- [INDEX.md](archive/INDEX.md) · [START_HERE.md](archive/START_HERE.md) · [WORK_COMPLETED.md](archive/WORK_COMPLETED.md)
- [FINAL_INTEGRATION_SUMMARY.md](archive/FINAL_INTEGRATION_SUMMARY.md) · [FINAL_STATUS.md](archive/FINAL_STATUS.md) · [PROJECT_STATUS.md](archive/PROJECT_STATUS.md)
- [INTEGRATION_COMPLETE_SUMMARY.md](archive/INTEGRATION_COMPLETE_SUMMARY.md) · [INTEGRATION_PROGRESS.md](archive/INTEGRATION_PROGRESS.md) · [INTEGRATION_REVIEW.md](archive/INTEGRATION_REVIEW.md) · [INTEGRATION_LOG.md](archive/INTEGRATION_LOG.md)
- [JAVASCRIPT_API_COMPLETE.md](archive/JAVASCRIPT_API_COMPLETE.md) · [ENTITY_SYSTEM_COMPLETE.md](archive/ENTITY_SYSTEM_COMPLETE.md) · [UTILITIES_COMPLETE.md](archive/UTILITIES_COMPLETE.md) · [EXAMPLES_PORTED.md](archive/EXAMPLES_PORTED.md) · [PHASE_6_COMPLETE.md](archive/PHASE_6_COMPLETE.md) · [TYPESCRIPT_FIX_COMPLETE.md](archive/TYPESCRIPT_FIX_COMPLETE.md)
- [BUILD_NOW.md](archive/BUILD_NOW.md) · [BUILD_READY.md](archive/BUILD_READY.md) · [BUILD_IN_PROGRESS.md](archive/BUILD_IN_PROGRESS.md) · [BUILD_STATUS.md](archive/BUILD_STATUS.md) · [BUILD_STATUS_FINAL.md](archive/BUILD_STATUS_FINAL.md) · [BUILD_SUCCESS.md](archive/BUILD_SUCCESS.md)
- [FILAMENT_BUILD_FIXES.md](archive/FILAMENT_BUILD_FIXES.md) · [FILAMENT_BUILD_SUCCESS.md](archive/FILAMENT_BUILD_SUCCESS.md) · [COMPILER_FIX.md](archive/COMPILER_FIX.md)
- [ELECTRON_BUILD_SITUATION.md](archive/ELECTRON_BUILD_SITUATION.md) · [ELECTRON_BUILD_STARTED.md](archive/ELECTRON_BUILD_STARTED.md) · [RATE_LIMIT_SITUATION.md](archive/RATE_LIMIT_SITUATION.md) · [IMPORTANT_APPROACH_CHANGE.md](archive/IMPORTANT_APPROACH_CHANGE.md)
- [CURRENT_STATUS_SUMMARY.md](archive/CURRENT_STATUS_SUMMARY.md) · [SESSION_PROGRESS.md](archive/SESSION_PROGRESS.md) · [SESSION_SUMMARY.md](archive/SESSION_SUMMARY.md)
