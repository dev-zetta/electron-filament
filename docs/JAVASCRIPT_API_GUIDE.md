# Filament JavaScript API Guide

**Version**: 1.0
**Status**: Complete
**Last Updated**: April 16, 2026

---

## Table of Contents

1. [Overview](#overview)
2. [Getting Started](#getting-started)
3. [API Reference](#api-reference)
4. [Examples](#examples)
5. [Best Practices](#best-practices)
6. [Error Handling](#error-handling)
7. [Performance Tips](#performance-tips)

---

## Overview

The Filament JavaScript API provides access to Google's Filament rendering engine from Electron applications. It offers a high-level, JavaScript-friendly interface to Filament's powerful 3D rendering capabilities.

### Key Features

- **High-quality 3D rendering** - Physically-based rendering (PBR)
- **Multiple backends** - OpenGL, Vulkan, Metal support
- **Easy integration** - Works seamlessly with Electron's BrowserWindow
- **Type-safe** - Full TypeScript definitions included
- **Memory-safe** - Automatic resource management

---

## Getting Started

### Basic Setup

```javascript
const { app, BrowserWindow, filament } = require('electron');

// Create engine
const engine = filament.createEngine({
  backend: 'opengl',
  featureLevel: 1
});

// Create resources
const renderer = engine.createRenderer();
const scene = engine.createScene();
const view = engine.createView();
const camera = engine.createCamera();

// Configure view
view.setScene(scene);
view.setCamera(camera);
view.setViewport(0, 0, 800, 600);

// Configure camera
camera.setProjection(45, 16/9, 0.1, 100);
camera.lookAt([0, 0, 5], [0, 0, 0], [0, 1, 0]);

// Cleanup when done
engine.destroy();
```

### With BrowserWindow

```javascript
const window = new BrowserWindow({ width: 800, height: 600 });
const swapChain = engine.createSwapChain(window);

// Render loop
function render() {
  if (renderer.beginFrame(swapChain)) {
    renderer.render(view);
    renderer.endFrame();
  }
  setTimeout(render, 16); // ~60 FPS
}
render();
```

---

## API Reference

### filament.createEngine(options?)

Creates a new Filament engine instance.

**Parameters:**
- `options` (optional): Engine configuration
  - `backend` (string): Graphics backend - `'default'`, `'opengl'`, `'vulkan'`, `'metal'`, `'noop'`
  - `featureLevel` (number): Feature level 0-3 (higher = more features)
  - `enableValidation` (boolean): Enable debug validation

**Returns:** `FilamentEngine`

**Example:**
```javascript
const engine = filament.createEngine({
  backend: 'opengl',
  featureLevel: 1,
  enableValidation: false
});
```

---

### FilamentEngine

The main engine class that manages all rendering resources.

#### engine.createRenderer()

Creates a renderer for rendering views.

**Returns:** `FilamentRenderer`

**Example:**
```javascript
const renderer = engine.createRenderer();
```

#### engine.createScene()

Creates a scene to hold entities.

**Returns:** `FilamentScene`

**Example:**
```javascript
const scene = engine.createScene();
```

#### engine.createView()

Creates a view (viewport) for rendering.

**Returns:** `FilamentView`

**Example:**
```javascript
const view = engine.createView();
```

#### engine.createCamera()

Creates a camera for viewing the scene.

**Returns:** `FilamentCamera`

**Example:**
```javascript
const camera = engine.createCamera();
```

#### engine.createSwapChain(window)

Creates a swap chain from a BrowserWindow.

**Parameters:**
- `window` (BrowserWindow): The window to render to

**Returns:** `FilamentSwapChain`

**Example:**
```javascript
const swapChain = engine.createSwapChain(mainWindow);
```

#### engine.createMaterial(packageData)

Creates a material from a compiled material package.

**Parameters:**
- `packageData` (ArrayBuffer | Uint8Array): Compiled material binary

**Returns:** `FilamentMaterial`

**Example:**
```javascript
const materialData = fs.readFileSync('material.filamat');
const material = engine.createMaterial(materialData);
```

#### engine.destroy()

Destroys the engine and all associated resources.

**Example:**
```javascript
engine.destroy();
```

#### engine.isDestroyed

Check if the engine has been destroyed.

**Type:** `boolean` (read-only)

**Example:**
```javascript
if (!engine.isDestroyed) {
  // Engine is still valid
}
```

---

### FilamentRenderer

Handles rendering of views to swap chains.

#### renderer.beginFrame(swapChain)

Begins a new frame.

**Parameters:**
- `swapChain` (FilamentSwapChain): The swap chain to render to

**Returns:** `boolean` - true if frame can be rendered

**Example:**
```javascript
if (renderer.beginFrame(swapChain)) {
  // Render frame
}
```

#### renderer.render(view)

Renders a view.

**Parameters:**
- `view` (FilamentView): The view to render

**Example:**
```javascript
renderer.render(view);
```

#### renderer.endFrame()

Ends the frame and presents.

**Example:**
```javascript
renderer.endFrame();
```

---

### FilamentScene

Container for entities (renderables, lights, etc.).

#### scene.addEntity(entityId)

Adds an entity to the scene.

**Parameters:**
- `entityId` (number): The entity ID to add

**Example:**
```javascript
scene.addEntity(entityId);
```

#### scene.removeEntity(entityId)

Removes an entity from the scene.

**Parameters:**
- `entityId` (number): The entity ID to remove

**Example:**
```javascript
scene.removeEntity(entityId);
```

---

### FilamentView

Represents a viewport into a scene.

#### view.setScene(scene)

Sets the scene to render.

**Parameters:**
- `scene` (FilamentScene): The scene to render

**Example:**
```javascript
view.setScene(scene);
```

#### view.setCamera(camera)

Sets the camera to use.

**Parameters:**
- `camera` (FilamentCamera): The camera to use

**Example:**
```javascript
view.setCamera(camera);
```

#### view.setViewport(x, y, width, height)

Sets the viewport dimensions.

**Parameters:**
- `x` (number): X coordinate
- `y` (number): Y coordinate
- `width` (number): Width in pixels
- `height` (number): Height in pixels

**Example:**
```javascript
view.setViewport(0, 0, 800, 600);
```

#### view.setPostProcessingEnabled(enabled)

Enables or disables post-processing.

**Parameters:**
- `enabled` (boolean): Whether to enable post-processing

**Example:**
```javascript
view.setPostProcessingEnabled(true);
```

---

### FilamentCamera

Defines the viewpoint and projection.

#### camera.setProjection(fov, aspect, near, far)

Sets perspective projection.

**Parameters:**
- `fov` (number): Field of view in degrees
- `aspect` (number): Aspect ratio (width/height)
- `near` (number): Near clipping plane
- `far` (number): Far clipping plane

**Example:**
```javascript
camera.setProjection(45, 16/9, 0.1, 100);
```

#### camera.setProjectionOrtho(left, right, bottom, top, near, far)

Sets orthographic projection.

**Parameters:**
- `left` (number): Left clipping plane
- `right` (number): Right clipping plane
- `bottom` (number): Bottom clipping plane
- `top` (number): Top clipping plane
- `near` (number): Near clipping plane
- `far` (number): Far clipping plane

**Example:**
```javascript
camera.setProjectionOrtho(-10, 10, -10, 10, 0.1, 100);
```

#### camera.lookAt(eye, center, up)

Sets camera position and orientation.

**Parameters:**
- `eye` (Array): Camera position [x, y, z]
- `center` (Array): Look-at target [x, y, z]
- `up` (Array): Up vector [x, y, z]

**Example:**
```javascript
camera.lookAt(
  [0, 2, 5],    // eye
  [0, 0, 0],    // center
  [0, 1, 0]     // up
);
```

#### camera.setExposure(aperture, shutterSpeed, sensitivity)

Sets camera exposure.

**Parameters:**
- `aperture` (number): Aperture (f-stop)
- `shutterSpeed` (number): Shutter speed (1/seconds)
- `sensitivity` (number): ISO sensitivity

**Example:**
```javascript
camera.setExposure(16.0, 1/125, 100);
```

---

## Examples

### Example 1: Basic Rendering

```javascript
const { app, BrowserWindow, filament } = require('electron');

let mainWindow;
let engine;
let renderer;
let swapChain;

app.whenReady().then(() => {
  // Create window
  mainWindow = new BrowserWindow({ width: 800, height: 600 });

  // Initialize Filament
  engine = filament.createEngine({ backend: 'opengl' });
  renderer = engine.createRenderer();
  const scene = engine.createScene();
  const view = engine.createView();
  const camera = engine.createCamera();

  // Configure
  view.setScene(scene);
  view.setCamera(camera);
  view.setViewport(0, 0, 800, 600);

  camera.setProjection(45, 800/600, 0.1, 100);
  camera.lookAt([0, 0, 5], [0, 0, 0], [0, 1, 0]);

  // Create swap chain
  swapChain = engine.createSwapChain(mainWindow);

  // Render loop
  function render() {
    if (renderer.beginFrame(swapChain)) {
      renderer.render(view);
      renderer.endFrame();
    }
    setTimeout(render, 16);
  }
  render();
});

app.on('before-quit', () => {
  if (engine) engine.destroy();
});
```

### Example 2: Multiple Views

```javascript
// Create two views for split-screen rendering
const view1 = engine.createView();
const view2 = engine.createView();
const camera1 = engine.createCamera();
const camera2 = engine.createCamera();

// Configure first view (left half)
view1.setScene(scene);
view1.setCamera(camera1);
view1.setViewport(0, 0, 400, 600);

// Configure second view (right half)
view2.setScene(scene);
view2.setCamera(camera2);
view2.setViewport(400, 0, 400, 600);

// Different camera angles
camera1.lookAt([5, 0, 0], [0, 0, 0], [0, 1, 0]);
camera2.lookAt([0, 5, 0], [0, 0, 0], [0, 0, 1]);

// Render both views
if (renderer.beginFrame(swapChain)) {
  renderer.render(view1);
  renderer.render(view2);
  renderer.endFrame();
}
```

### Example 3: Error Handling

```javascript
try {
  const engine = filament.createEngine({ backend: 'opengl' });

  try {
    const renderer = engine.createRenderer();
    const scene = engine.createScene();

    // ... use resources

  } catch (error) {
    console.error('Rendering error:', error);
  } finally {
    engine.destroy();
  }

} catch (error) {
  console.error('Failed to create engine:', error);
}
```

---

## Best Practices

### 1. Resource Management

Always destroy the engine when done:

```javascript
// Good
try {
  const engine = filament.createEngine();
  // ... use engine
} finally {
  engine.destroy();
}

// Bad - memory leak
const engine = filament.createEngine();
// ... use engine
// Never destroyed!
```

### 2. Check isDestroyed

Check if engine is destroyed before use:

```javascript
if (!engine.isDestroyed) {
  const renderer = engine.createRenderer();
}
```

### 3. Render Loop

Use requestAnimationFrame or setTimeout for render loop:

```javascript
// Good - controlled frame rate
function render() {
  if (renderer.beginFrame(swapChain)) {
    renderer.render(view);
    renderer.endFrame();
  }
  setTimeout(render, 16); // ~60 FPS
}

// Better - sync with display
function render() {
  if (renderer.beginFrame(swapChain)) {
    renderer.render(view);
    renderer.endFrame();
  }
  requestAnimationFrame(render);
}
```

### 4. Window Resize

Update viewport on window resize:

```javascript
mainWindow.on('resize', () => {
  const { width, height } = mainWindow.getBounds();
  view.setViewport(0, 0, width, height);
  camera.setProjection(45, width/height, 0.1, 100);
});
```

### 5. Error Handling

Always wrap Filament calls in try-catch:

```javascript
try {
  const engine = filament.createEngine();
  // ... use engine
} catch (error) {
  console.error('Filament error:', error);
  // Handle error gracefully
}
```

---

## Error Handling

### Common Errors

#### "Engine has been destroyed"

Occurs when trying to use a destroyed engine.

**Solution:**
```javascript
if (!engine.isDestroyed) {
  // Safe to use
}
```

#### "Invalid backend"

Occurs when specifying an invalid backend.

**Solution:**
```javascript
// Valid backends
const engine = filament.createEngine({
  backend: 'opengl' // or 'vulkan', 'metal', 'default', 'noop'
});
```

#### "Feature level must be between 0 and 3"

Occurs when specifying invalid feature level.

**Solution:**
```javascript
const engine = filament.createEngine({
  featureLevel: 1 // Must be 0, 1, 2, or 3
});
```

#### "Invalid window: must be a BrowserWindow instance"

Occurs when passing invalid window to createSwapChain.

**Solution:**
```javascript
const window = new BrowserWindow({ width: 800, height: 600 });
const swapChain = engine.createSwapChain(window); // Pass BrowserWindow
```

---

## Performance Tips

### 1. Reuse Resources

Create resources once and reuse them:

```javascript
// Good
const engine = filament.createEngine();
const renderer = engine.createRenderer();
// Reuse renderer for all frames

// Bad
function render() {
  const renderer = engine.createRenderer(); // Creates new renderer every frame!
  // ...
}
```

### 2. Minimize State Changes

Group rendering by material/state:

```javascript
// Good - render all objects with same material together
renderer.render(view1); // Material A
renderer.render(view2); // Material A
renderer.render(view3); // Material B

// Bad - alternating materials
renderer.render(view1); // Material A
renderer.render(view3); // Material B
renderer.render(view2); // Material A (state change!)
```

### 3. Use Appropriate Feature Level

Lower feature levels are faster:

```javascript
// For simple rendering
const engine = filament.createEngine({ featureLevel: 0 });

// For advanced effects
const engine = filament.createEngine({ featureLevel: 3 });
```

### 4. Disable Post-Processing When Not Needed

```javascript
view.setPostProcessingEnabled(false); // Faster
```

### 5. Optimize Viewport Size

Smaller viewports render faster:

```javascript
// Full resolution
view.setViewport(0, 0, 1920, 1080);

// Half resolution (4x faster)
view.setViewport(0, 0, 960, 540);
```

---

## TypeScript Support

Full TypeScript definitions are included:

```typescript
import { filament, FilamentEngine, FilamentRenderer } from 'electron';

const engine: FilamentEngine = filament.createEngine({
  backend: 'opengl',
  featureLevel: 1
});

const renderer: FilamentRenderer = engine.createRenderer();
```

---

## Next Steps

- See [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) for advanced features
- Check [sample-filament-app.js](../samples/sample-filament-app.js) for complete example
- Read [WORK_COMPLETED.md](archive/WORK_COMPLETED.md) for implementation details

---

**Last Updated**: April 16, 2026
**API Version**: 1.0
**Status**: Complete
