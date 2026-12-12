# Filament + Electron Integration - Complete API Documentation

## Table of Contents
- [Overview](#overview)
- [Installation & Setup](#installation--setup)
- [Architecture](#architecture)
- [JavaScript API Reference](#javascript-api-reference)
  - [Engine](#engine)
  - [Renderer](#renderer)
  - [Scene](#scene)
  - [View](#view)
  - [Camera](#camera)
  - [SwapChain](#swapchain)
  - [VertexBuffer](#vertexbuffer)
  - [IndexBuffer](#indexbuffer)
  - [Material & MaterialInstance](#material--materialinstance)
- [Complete Working Example](#complete-working-example)
- [Troubleshooting](#troubleshooting)

---

## Overview

This integration brings **Google's Filament rendering engine** into **Electron.js**, enabling high-performance physically-based 3D graphics in desktop applications built with web technologies.

### Key Features
- ✅ **Physically-based rendering** with PBR materials
- ✅ **Multi-platform support** (Linux/macOS/Windows)
- ✅ **OpenGL/Vulkan/Metal backends**
- ✅ **Seamless Electron integration** with BrowserWindow
- ✅ **Native performance** - no WebGL overhead

### Current Status: ~85% Complete
- ✅ Engine creation and core objects
- ✅ Buffer upload with staging buffers
- ✅ Render loop integration
- ⏳ Material system (requires pre-compiled .fmat files)

---

## Installation & Setup

### Prerequisites

```bash
# Required tools
- CMake 3.22.1+
- Ninja 1.10+
- Node.js 18+
- Python 3.8+
- GCC/G++ or Clang 16+
- ~10GB disk space
```

### Quick Start

```bash
# 1. Check prerequisites
./check-prerequisites.sh

# 2. Build Filament (30-60 min)
cd filament
./build-for-electron.sh
export FILAMENT_DIR=$(pwd)

# 3. Build Electron (1-2 hours)
cd electron
e sync
e build

# 4. Run example
./out/Debug/Electron ../sample-minimal-cube.js
```

---

## Architecture

```
┌─────────────────────────────────────────┐
│     JavaScript/TypeScript API           │
│  (filament.createEngine, etc.)          │
├─────────────────────────────────────────┤
│   Node.js Native Bindings (C++)        │
│   (gin_helper wrappers)                 │
├─────────────────────────────────────────┤
│   Filament C++ Library                  │
│   (Engine, Renderer, Scene, View...)    │
├─────────────────────────────────────────┤
│   Graphics Backend                      │
│   (OpenGL, Vulkan, Metal)               │
└─────────────────────────────────────────┘
```

### Integration Pattern
- **Reference-based**: Filament referenced from build location
- **Static linking**: Pre-built libraries linked into Electron
- **Platform abstraction**: Single API for all platforms

---

## JavaScript API Reference

### Accessing the API

```javascript
// Method 1: Via require (recommended)
const { filament } = require('electron');

// Method 2: Via constructor
const { FilamentEngine } = require('electron');
```

---

### Engine

The main entry point for the Filament rendering system.

#### Construction

```javascript
const engine = filament.createEngine(options);
```

**Options:**
| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `backend` | string | `"default"` | Graphics backend: `"opengl"`, `"vulkan"`, `"metal"`, or `"default"` |
| `featureLevel` | number | `1` | Feature level (0-3, higher = more features) |
| `enableValidation` | boolean | `false` | Enable debug validation |

**Example:**
```javascript
const engine = filament.createEngine({
  backend: 'opengl',      // Use OpenGL backend
  featureLevel: 1         // Medium feature level
});
```

#### Methods

##### `createRenderer()` → `Renderer`

Creates a Renderer object for rendering scenes.

```javascript
const renderer = engine.createRenderer();
```

##### `createScene()` → `Scene`

Creates a Scene object to hold renderable entities.

```javascript
const scene = engine.createScene();
```

##### `createView()` → `View`

Creates a View object defining what to render.

```javascript
const view = engine.createView();
```

##### `createCamera()` → `Camera`

Creates a Camera object for viewing the scene.

```javascript
const camera = engine.createCamera();
```

##### `createSwapChain(window)` → `SwapChain`

Creates a SwapChain for rendering to an Electron BrowserWindow.

**Parameters:**
- `window`: Electron BrowserWindow instance

```javascript
const swapChain = engine.createSwapChain(browserWindow);
```

##### `createVertexBuffer(options)` → `VertexBuffer`

Creates a VertexBuffer with geometry data.

**Options:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `vertexCount` | number | ✅ | Number of vertices |
| `attributes` | array | ✅ | Array of vertex attribute definitions |
| `data` | TypedArray | ✅ | Vertex data (Float32Array, etc.) |

**Attribute Definition:**
```javascript
{
  name: string,      // "position", "normal", "texCoord", etc.
  type: string,      // "float", "float2", "float3", "float4", etc.
  offset: number,    // Byte offset in vertex data
  stride: number     // Byte stride between vertices
}
```

**Example:**
```javascript
const vertexBuffer = engine.createVertexBuffer({
  vertexCount: 24,
  attributes: [
    { name: "position", type: "float3", offset: 0, stride: 12 },
    { name: "normal", type: "float3", offset: 12, stride: 32 },
    { name: "texCoord", type: "float2", offset: 24, stride: 32 }
  ],
  data: new Float32Array(vertices)
});
```

##### `createIndexBuffer(options)` → `IndexBuffer`

Creates an IndexBuffer for indexed geometry.

**Options:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `indexCount` | number | ✅ | Number of indices |
| `type` | string | ❌ | `"uint16"` or `"uint32"` (default: `"uint16"`) |
| `data` | TypedArray | ✅ | Index data (Uint16Array, Uint32Array) |

**Example:**
```javascript
const indexBuffer = engine.createIndexBuffer({
  indexCount: 36,
  type: "uint32",
  data: new Uint32Array(indices)
});
```

##### `getDefaultMaterial()` → `Material`

Returns Filament's built-in default material.

```javascript
const material = engine.getDefaultMaterial();
```

##### `buildRenderable(options)` → `number` (Entity ID)

Builds a renderable entity from geometry and material.

**Options:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `vertexBuffer` | VertexBuffer | ✅ | Vertex buffer containing geometry |
| `indexBuffer` | IndexBuffer | ✅ | Index buffer for indexed drawing |
| `materialInstance` | MaterialInstance | ❌ | Material instance (optional) |
| `indexCount` | number | ✅ | Number of indices to render |

**Returns:** Entity ID (number) or 0 on failure

**Example:**
```javascript
const entity = engine.buildRenderable({
  vertexBuffer: vertexBuffer,
  indexBuffer: indexBuffer,
  materialInstance: materialInstance,
  indexCount: 36
});
```

##### `destroy()` → `void`

Destroys the engine and all associated resources.

```javascript
engine.destroy();
```

#### Properties

| Property | Type | Description |
|----------|------|-------------|
| `isDestroyed` | boolean | True if engine has been destroyed |

---

### Renderer

Handles frame rendering operations.

#### Methods

##### `beginFrame(swapChain)` → `boolean`

Begins a new frame. Must be called before rendering.

**Returns:** `true` if frame can be rendered, `false` otherwise

```javascript
if (renderer.beginFrame(swapChain)) {
  // Safe to render
}
```

##### `render(view)` → `void`

Renders the specified view.

```javascript
renderer.render(view);
```

##### `endFrame()` → `void`

Ends the current frame. Must be called after rendering.

```javascript
renderer.endFrame();
```

---

### Scene

Contains renderable entities and lights.

#### Methods

##### `addEntity(entityId)` → `void`

Adds an entity to the scene.

```javascript
scene.addEntity(entityId);
```

##### `removeEntity(entityId)` → `void`

Removes an entity from the scene.

```javascript
scene.removeEntity(entityId);
```

---

### View

Defines what should be rendered and how.

#### Methods

##### `setScene(scene)` → `void`

Sets the scene to render.

```javascript
view.setScene(scene);
```

##### `setCamera(camera)` → `void`

Sets the camera for this view.

```javascript
view.setCamera(camera);
```

##### `setViewport(x, y, width, height)` → `void`

Sets the viewport rectangle.

```javascript
view.setViewport(0, 0, 800, 600);
```

---

### Camera

Defines the viewing transformation.

#### Methods

##### `setProjection(fov, aspect, near, far)` → `void`

Sets perspective projection.

**Parameters:**
- `fov`: Field of view in degrees (e.g., 45)
- `aspect`: Aspect ratio (width/height)
- `near`: Near clipping plane distance
- `far`: Far clipping plane distance

```javascript
camera.setProjection(45, 16/9, 0.1, 100);
```

##### `lookAt(eye, center, up)` → `void`

Positions the camera using look-at transformation.

**Parameters:**
- `eye`: Camera position [x, y, z]
- `center`: Point to look at [x, y, z]
- `up`: Up vector [x, y, z]

```javascript
camera.lookAt([0, 0, 5], [0, 0, 0], [0, 1, 0]);
```

---

### SwapChain

Manages buffer swapping for window rendering.

**Note:** SwapChain is created automatically via `engine.createSwapChain(window)` and used internally by the render loop.

---

### VertexBuffer

Holds vertex geometry data.

#### Properties

| Property | Type | Description |
|----------|------|-------------|
| `vertexCount` | number | Number of vertices in buffer |

---

### IndexBuffer

Holds index data for indexed geometry.

#### Properties

| Property | Type | Description |
|----------|------|-------------|
| `indexCount` | number | Number of indices in buffer |

---

### Material & MaterialInstance

Materials define how objects are shaded.

#### Material

##### `createInstance()` → `MaterialInstance`

Creates a new material instance.

```javascript
const material = engine.getDefaultMaterial();
const instance = material.createInstance();
```

##### `getDefaultInstance()` → `MaterialInstance`

Returns the default material instance.

```javascript
const instance = material.getDefaultInstance();
```

#### MaterialInstance

Used in `buildRenderable()` to specify shading for renderables.

---

## Complete Working Example

### Minimal Cube Rendering

```javascript
#!/usr/bin/env node
/**
 * Minimal Cube Rendering Sample
 * Demonstrates basic Filament rendering with position-only vertices
 */

const { app, BrowserWindow } = require('electron');

let mainWindow = null;
let engine = null;
let renderer = null;
let scene = null;
let view = null;
let camera = null;
let swapChain = null;
let cubeEntity = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  // Load a simple HTML page with dark background
  mainWindow.loadURL(
    'data:text/html,<html><body style="margin:0;background:#1a1a2e"></body></html>',
  );

  mainWindow.webContents.on('did-finish-load', () => {
    initFilament();
  });

  mainWindow.on('closed', () => {
    cleanupFilament();
    mainWindow = null;
  });

  // Handle window resize
  mainWindow.on('resize', () => {
    if (view && camera) {
      const bounds = mainWindow.getBounds();
      view.setViewport(0, 0, bounds.width, bounds.height);
      camera.setProjection(45, bounds.width / bounds.height, 0.1, 100);
    }
  });
}

function initFilament() {
  console.log('=== Minimal Cube Rendering Sample ===\n');

  try {
    // Step 1: Create Filament engine with OpenGL backend
    engine = require('electron').filament.createEngine({
      backend: 'opengl',
      featureLevel: 1,
    });
    console.log('✓ Engine created');

    // Step 2: Create renderer
    renderer = engine.createRenderer();
    console.log('✓ Renderer created');

    // Step 3: Create scene
    scene = engine.createScene();
    console.log('✓ Scene created');

    // Step 4: Create view
    view = engine.createView();
    console.log('✓ View created');

    // Step 5: Create camera
    camera = engine.createCamera();
    console.log('✓ Camera created');

    // Step 6: Create swap chain for window rendering
    swapChain = engine.createSwapChain(mainWindow);
    console.log('✓ Swap chain created');

    // Configure view
    const bounds = mainWindow.getBounds();
    view.setScene(scene);
    view.setCamera(camera);
    view.setViewport(0, 0, bounds.width, bounds.height);
    console.log('✓ View configured');

    // Configure camera - perspective projection
    camera.setProjection(45, bounds.width / bounds.height, 0.1, 100);
    camera.lookAt([0, 0, 8], [0, 0, 0], [0, 1, 0]);
    console.log('✓ Camera configured');

    // Step 7: Create cube geometry
    createCubeGeometry();

    console.log('\n=== Filament initialization complete ===');
    console.log('Starting render loop...\n');

    // Start the render loop
    startRenderLoop();
  } catch (error) {
    console.error('Failed to initialize Filament:', error);
    app.quit();
  }
}

function createCubeGeometry() {
  console.log('--- Creating Cube Geometry (position-only) ---');

  // Simple cube with position-only vertices (no normals, no texcoords)
  // Each vertex is just x, y, z (3 floats = 12 bytes per vertex)
  const vertices = new Float32Array([
    // Front face
    -0.5, -0.5, 0.5,
     0.5, -0.5, 0.5,
     0.5,  0.5, 0.5,
    -0.5,  0.5, 0.5,

    // Back face
    -0.5, -0.5, -0.5,
     0.5, -0.5, -0.5,
     0.5,  0.5, -0.5,
    -0.5,  0.5, -0.5,

    // Top face
    -0.5,  0.5, -0.5,
     0.5,  0.5, -0.5,
     0.5,  0.5,  0.5,
    -0.5,  0.5,  0.5,

    // Bottom face
    -0.5, -0.5, -0.5,
     0.5, -0.5, -0.5,
     0.5, -0.5,  0.5,
    -0.5, -0.5,  0.5,

    // Right face
     0.5, -0.5, -0.5,
     0.5,  0.5, -0.5,
     0.5,  0.5,  0.5,
     0.5, -0.5,  0.5,

    // Left face
    -0.5, -0.5, -0.5,
    -0.5,  0.5, -0.5,
    -0.5,  0.5,  0.5,
    -0.5, -0.5,  0.5,
  ]);

  // Index data (triangles)
  const indices = new Uint32Array([
    // Front face
    0, 1, 2,  0, 2, 3,
    // Back face
    4, 6, 5,  4, 7, 6,
    // Top face
    8, 10, 9,  8, 11, 10,
    // Bottom face
    12, 14, 13,  12, 15, 14,
    // Right face
    16, 18, 17,  16, 19, 18,
    // Left face
    20, 22, 21,  20, 23, 22,
  ]);

  console.log(`Vertices: ${vertices.length / 3} vertices × 3 floats = ${vertices.length} floats`);
  console.log(`Indices: ${indices.length} indices (${indices.length / 3} triangles)`);

  // Create vertex buffer with position-only attribute
  const vertexBuffer = engine.createVertexBuffer({
    vertexCount: 24,
    attributes: [
      { name: 'position', type: 'float3', offset: 0, stride: 12 },
    ],
    data: vertices,
  });
  console.log('✓ Vertex buffer created');

  // Create index buffer
  const indexBuffer = engine.createIndexBuffer({
    indexCount: 36,
    type: 'uint32',
    data: indices,
  });
  console.log('✓ Index buffer created');

  // Get the default material (compatible with position-only vertices)
  const materialInstance = engine.getDefaultMaterial();
  console.log('✓ Default material obtained');

  // Build renderable using the simplified API
  cubeEntity = engine.buildRenderable({
    vertexBuffer: vertexBuffer,
    indexBuffer: indexBuffer,
    materialInstance: materialInstance,
    indexCount: 36,
  });
  console.log(`✓ Renderable built, entity ID: ${cubeEntity}`);

  // Add entity to scene
  if (cubeEntity > 0) {
    scene.addEntity(cubeEntity);
    console.log('✓ Entity added to scene');
  }
}

let renderLoopId = null;

function startRenderLoop() {
  function render() {
    try {
      // Render frame
      if (renderer && swapChain && view && !engine.isDestroyed) {
        if (renderer.beginFrame(swapChain)) {
          renderer.render(view);
          renderer.endFrame();
        }
      }

      // Continue loop
      if (mainWindow && !mainWindow.isDestroyed()) {
        renderLoopId = setTimeout(render, 16); // ~60 FPS
      }
    } catch (error) {
      console.error('Render error:', error);
    }
  }

  render();
}

function cleanupFilament() {
  console.log('\n--- Cleaning Up ---');

  if (renderLoopId) {
    clearTimeout(renderLoopId);
    renderLoopId = null;
  }

  if (engine && !engine.isDestroyed) {
    engine.destroy();
    console.log('✓ Engine destroyed');
  }

  engine = null;
  renderer = null;
  scene = null;
  view = null;
  camera = null;
  swapChain = null;
  cubeEntity = null;
}

// App lifecycle
app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  cleanupFilament();
});
```

---

## Troubleshooting

### Issue: Segfault on engine creation with Vulkan backend

**Solution:** Use OpenGL backend instead:
```javascript
const engine = filament.createEngine({ backend: 'opengl' });
```

Vulkan has conflicts with Chromium's GPU management in Electron.

### Issue: "missing required attributes" error

**Cause:** Vertex buffer doesn't match material's expected attributes.

**Solution:** Ensure vertex attributes match the material requirements, or use a compatible material.

### Issue: Window not displaying

**Cause:** GBM permission issues on Linux.

**Solution:** Run with `--disable-gpu-sandbox` flag:
```bash
./electron --disable-gpu-sandbox your-app.js
```

### Issue: Build fails with missing Filament headers

**Solution:** Ensure `FILAMENT_DIR` environment variable is set:
```bash
export FILAMENT_DIR=/path/to/filament
```

---

## Performance Notes

- **OpenGL backend**: Recommended for Electron integration, best compatibility
- **Vulkan backend**: Not recommended due to Chromium conflicts
- **Feature level 1**: Good balance of features and performance
- **Buffer uploads**: Use Float32Array for vertices, Uint16Array/Uint32Array for indices

---

## Future Enhancements

- [ ] Transform components (position, rotation, scale)
- [ ] Light support
- [ ] Texture loading
- [ ] Material creation from shader source
- [ ] glTF model loading
- [ ] Post-processing effects

---

## External Resources

- **Filament Docs**: https://google.github.io/filament/
- **Filament GitHub**: https://github.com/google/filament
- **Electron Docs**: https://www.electronjs.org/docs
- **PBR Rendering**: https://google.github.io/filament/Tutorials/gltf/PBR.html

---

**Last Updated**: 2024
**Project Status**: ~85% Complete - Core infrastructure ready, material system needs .fmat files