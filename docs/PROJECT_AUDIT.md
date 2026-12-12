# Filament + Electron Project Audit

**Verified:** September 5, 2026

## Current working state

- Filament builds successfully with Chromium's Clang, sysroot, and bundled
  libc++ ABI. The installed archives use `std::__Cr`; the previous archives
  used incompatible `std::__1` symbols.
- The Electron executable links successfully against the rebuilt Filament
  archives and starts normally.
- The default integration smoke suite passes all 18 tests on the OpenGL
  backend. Vulkan is now opt-in because initialization currently crashes in
  native driver code on the tested RADV device.
- The compositor/render-surface bridge is still incomplete. Core objects work,
  but successful object creation does not yet prove that Filament output can be
  presented correctly inside a BrowserWindow.

## Repository map

This workspace contains four relevant Git histories:

| Location | Role | State after audit |
| --- | --- | --- |
| Project root | Documentation, examples, tests, orchestration | Initial checkpoint plus smoke-test fix |
| `electron/` | Earlier canonical Electron fork | Clean, but behind the active integration implementation |
| `electron-chromium/src/electron/` | Electron checkout used by the live Chromium build | `filament-integration` branch with the active integration checkpoint |
| `filament/` | Upstream Filament plus Electron build tooling | Clean with checkpoint and Chromium ABI build fix |

Generated build logs, diagnostic text files, Filament install products, and
large dependency/build checkouts remain on disk but are intentionally ignored.

## Issues found

### Fixed during this audit

1. **Blocking C++ ABI mismatch.** Filament had been compiled against the system
   libc++ namespace while Electron links Chromium's bundled libc++. The build
   scripts now use Chromium's compiler, headers, sysroot, and static runtime,
   then verify the archive ABI before reporting success.
2. **Misleading build-script variants.** The experimental Clang, fixed, and
   libstdc++ entry points could recreate incompatible archives. They now all
   delegate to the verified build path.
3. **Unreliable smoke test.** The test described Vulkan as optional but invoked
   it in-process, where a native crash cannot be caught by JavaScript. Vulkan is
   now run only when `FILAMENT_TEST_VULKAN=1` is explicitly set.
4. **Generated artifacts staged for commit.** The 115 MB Filament install tree
   and local build logs were removed from the index and ignored without being
   deleted from disk.

### Still open

1. **Two divergent Electron source trees.** The active build checkout contains
   substantially more integration work than `electron/`, while
   `copy-integration-code.sh` still treats `electron/` as the source. These must
   be consolidated before that copy script is used again.
2. **Native wrapper lifetime safety.** Child wrappers retain raw engine/resource
   pointers. Calling a child after `engine.destroy()`, or allowing the engine
   wrapper to be garbage-collected first, can dereference invalid native state.
3. **Vulkan crash.** Engine initialization segfaults on the tested RADV device.
   It needs isolated-process diagnostics before Vulkan can be enabled in the
   default suite.
4. **Window presentation is unfinished.** The render-surface path creates the
   building blocks, but BrowserWindow compositor attachment, synchronization,
   resize handling, and visible-output validation remain incomplete.
5. **Documentation drift.** Historical status files report mutually exclusive
   completion percentages and build outcomes. This audit is the authoritative
   handoff until those documents are consolidated.

## Recommended next work

1. Port the active `filament-integration` branch back into `electron/` and make
   the build checkout reproducible from that single source.
2. Introduce a shared/weak engine lifetime token for every native child wrapper
   and add use-after-destroy tests.
3. Run Vulkan coverage in a subprocess and capture a debugger backtrace.
4. Complete one compositor-backed BrowserWindow sample with resize and shutdown
   coverage before expanding the high-level API further.
