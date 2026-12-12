# Filament + Electron: Proper GPU Integration Design

## The Problem

Filament and Chromium both manage their own GPU contexts. Currently, Filament
renders to a native window handle that Chromium's compositor also owns, so
Chromium overwrites Filament's output every frame. The app freezes because
both are fighting over the same surface.

## How WebGL Solves This (The Model to Follow)

WebGL in Chromium works through this pipeline:

```
WebGL GL context  →  DrawingBuffer (FBO)  →  SharedImage (GPU texture)
    →  viz::TransferableResource  →  cc::TextureLayer  →  Compositor
```

Key components:
1. **DrawingBuffer**: Manages an FBO that WebGL renders into
2. **SharedImage**: A GPU texture handle that can be shared across contexts
3. **TextureLayer**: A compositor layer that displays a SharedImage
4. **PrepareTransferableResource()**: Exports the SharedImage for the compositor

The compositor never touches WebGL's GL context directly. WebGL renders to its
own FBO, and the result is shared via GPU texture handles.

## Proper Filament Integration Architecture

```
Filament Engine (own GL context)
    │
    ▼
Filament RenderTarget → Filament Texture (color attachment)
    │
    ▼
SharedImage (GPU texture shared between contexts)
    │
    ▼
cc::TextureLayer (compositor layer in the render tree)
    │
    ▼
Chromium Compositor → Screen
```

### Option A: Shared GL Context + SharedImage (Recommended)

1. Create Filament Engine with `sharedContext` pointing to Chromium's EGL context
2. Both contexts can access the same GL textures
3. Filament renders to a RenderTarget backed by a Filament Texture
4. That texture's GL name is wrapped in a SharedImage
5. A TextureLayer displays it in the compositor

**Pros**: Zero-copy, both contexts share the same GPU memory
**Cons**: Thread synchronization needed, platform-specific context extraction

### Option B: Separate Contexts + DMA-BUF/SharedImage Transfer

1. Filament has its own GL context (current behavior)
2. Filament renders to a RenderTarget
3. Export the texture via DMA-BUF (Linux) / IOSurface (macOS) / DXGI (Windows)
4. Import into Chromium as a SharedImage
5. TextureLayer displays it

**Pros**: No context sharing complexity, clean separation
**Cons**: Requires platform-specific texture export/import

### Option C: Filament as a Custom Compositor Layer

1. Create a new `cc::Layer` subclass (like `cc::TextureLayer`)
2. This layer owns a Filament Engine + Scene
3. On each compositor frame, it renders Filament to an FBO
4. The FBO result is submitted as a compositor resource

**Pros**: Deepest integration, works with Chromium's frame scheduling
**Cons**: Most complex, requires understanding Chromium's compositor internals

## Implementation Plan (Option A)

### Status: In Progress

**Completed:**
- ✅ `FilamentRenderSurface` class created (`filament_render_surface.h/cc`)
- ✅ SharedImage creation via `SharedImageInterface`
- ✅ Filament RenderTarget with color + depth textures
- ✅ `cc::TextureLayer` with `PrepareTransferableResource()` implementation
- ✅ `createRenderSurface()` exposed to JavaScript
- ✅ Build succeeds — all files compile and link

**Remaining (in order):**
1. Wire `TextureLayer` into a `BrowserWindow`'s compositor layer tree
2. Copy/blit Filament's RenderTarget output to the SharedImage after each frame
   (or switch to `Texture::Builder::import()` for zero-copy)
3. Modify the render loop: render to RenderTarget, call `MarkFrameReady()`
4. Write a working example that shows actual Filament output in a window
5. Handle resize (recreate SharedImage + RenderTarget on window resize)

### Phase 1: Shared Context Setup

```cpp
// filament_engine.cc - Initialize with shared context
bool FilamentEngine::Initialize(const FilamentEngineOptions& options) {
  filament::Engine::Builder builder;
  builder.backend(backend);

  // Get Chromium's EGL context handle
  gl::GLContext* gl_context = gl::GLContext::GetCurrent();
  if (gl_context) {
    void* native_context = gl_context->GetHandle();
    builder.sharedContext(native_context);
  }

  engine_ = builder.build();
}
```

### Phase 2: Render to Texture

```cpp
// New: FilamentRenderSurface - manages the FBO + SharedImage bridge
class FilamentRenderSurface {
  filament::Texture* color_texture_;    // Filament texture (color attachment)
  filament::Texture* depth_texture_;    // Filament texture (depth attachment)
  filament::RenderTarget* render_target_; // Filament render target

  // Chromium side
  scoped_refptr<gpu::ClientSharedImage> shared_image_;
  GLuint shared_texture_id_;  // GL texture name shared between contexts
};
```

### Phase 3: Compositor Integration

```cpp
// Bridge Filament's output to Chromium's compositor
class FilamentTextureLayer : public cc::TextureLayerClient {
  bool PrepareTransferableResource(
      viz::TransferableResource* resource,
      viz::ReleaseCallback* release_callback) override {
    // Export the SharedImage as a TransferableResource
    // The compositor will display this texture
  }
};
```

### Phase 4: JavaScript API

```javascript
// Create a Filament view that renders into an HTML element
const surface = engine.createRenderSurface(element, width, height);
const view = engine.createView();
view.setRenderTarget(surface.renderTarget);

// Render loop - Filament renders to texture, compositor displays it
function render() {
  renderer.beginFrame(surface);
  renderer.render(view);
  renderer.endFrame();
  // Compositor automatically picks up the new texture content
  requestAnimationFrame(render);
}
```

## Files to Create/Modify

### New Files
- `filament_render_surface.h/cc` - Manages FBO + SharedImage bridge
- `filament_texture_layer.h/cc` - cc::TextureLayerClient implementation

### Modified Files
- `filament_engine.cc` - Add sharedContext support
- `filament_renderer.cc` - Support rendering to RenderTarget
- `filament_view.cc` - Support setting a RenderTarget on the view
- `BUILD.gn` - Add new deps (gpu/command_buffer, cc, viz)

## Complexity Assessment

This is a **significant engineering effort** (~2-4 weeks for a senior Chromium developer):

- Understanding Chromium's compositor pipeline
- Correct GPU synchronization (sync tokens, fences)
- Platform-specific context sharing (EGL/GLX/Metal/D3D)
- Correct resource lifecycle management
- Thread safety (compositor thread vs main thread vs GPU thread)

The WebGL integration in Chromium is ~15,000 lines of code across DrawingBuffer,
WebGLRenderingContextBase, and the GPU command buffer. A Filament integration
would be simpler (no need for the full WebGL API surface) but still substantial.
