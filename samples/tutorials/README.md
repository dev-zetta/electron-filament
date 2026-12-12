# Filament + Electron Tutorials

- [Back to Samples Index](../README.md) · [Root README](../../README.md) · [Documentation Index](../../docs/README.md)

This directory contains progressive tutorial applications ported from Filament's C++ samples to Electron/JavaScript:
- [01-hello-triangle.js](01-hello-triangle.js) · [02-hello-pbr.js](02-hello-pbr.js) · [03-textured-quad.js](03-textured-quad.js) · [04-multiple-objects.js](04-multiple-objects.js)
- [05-scene-graph.js](05-scene-graph.js) · [06-camera-controls.js](06-camera-controls.js) · [07-performance-test.js](07-performance-test.js) · [08-api-test-suite.js](08-api-test-suite.js)

---

## Examples

### 01 - Hello Triangle ⭐
**File**: `01-hello-triangle.js`
**Port of**: `filament/samples/hellotriangle.cpp`
**Difficulty**: Beginner

The most basic Filament example. Renders a spinning colored triangle.

**Demonstrates**:
- Engine initialization
- Vertex and index buffer creation
- Basic material
- Renderable entity
- Camera setup
- Animation loop

**Run**:
```bash
cd electron
./out/Debug/Electron ../examples/01-hello-triangle.js
```

---

### 02 - Hello PBR ⭐
**File**: `02-hello-pbr.js`
**Port of**: `filament/samples/hellopbr.cpp`
**Difficulty**: Intermediate

Demonstrates physically-based rendering with metallic-roughness workflow.

**Demonstrates**:
- PBR material creation
- Metallic and roughness parameters
- Directional light (sun)
- IBL (image-based lighting)
- 3D mesh rendering

**Run**:
```bash
cd electron
./out/Debug/Electron ../examples/02-hello-pbr.js
```

**Material Parameters**:
- Base Color: RGB(0.8, 0.8, 0.8)
- Metallic: 1.0 (full metal)
- Roughness: 0.4 (slightly rough)
- Reflectance: 0.5

---

### 03 - Textured Quad
**File**: `03-textured-quad.js`
**Port of**: `filament/samples/texturedquad.cpp`
**Difficulty**: Intermediate

Shows how to apply textures to geometry.

**Demonstrates**:
- Texture loading
- UV mapping
- Textured materials
- Quad rendering

**Run**:
```bash
cd electron
./out/Debug/Electron ../examples/03-textured-quad.js
```

---

### 04 - Multiple Objects ⭐ NEW
**File**: `04-multiple-objects.js`
**Difficulty**: Beginner

Renders multiple objects with different geometries and animations.

**Demonstrates**:
- Multiple entities
- Different geometries (cube, sphere, plane)
- Independent animations
- Entity management
- Scene organization

**Run**:
```bash
cd electron
./out/Debug/Electron ../examples/04-multiple-objects.js
```

**Features**:
- 5 objects with different animations
- Red cube (Y rotation)
- Green cube (X rotation)
- Blue sphere (bobbing)
- Yellow sphere (orbiting)
- Gray plane (ground)

---

### 05 - Scene Graph ⭐ NEW
**File**: `05-scene-graph.js`
**Difficulty**: Intermediate

Demonstrates hierarchical transforms with parent-child relationships.

**Demonstrates**:
- Parent-child relationships
- Hierarchical transforms
- Multi-level hierarchy (grandchildren)
- Transform inheritance
- World matrix calculation

**Run**:
```bash
cd electron
./out/Debug/Electron ../examples/05-scene-graph.js
```

**Hierarchy**:
```
Parent (Cube)
├─ Child 1 (Sphere)
│  └─ Grandchild (Sphere)
└─ Child 2 (Sphere)
```

---

### 06 - Camera Controls ⭐ NEW
**File**: `06-camera-controls.js`
**Difficulty**: Intermediate

Interactive camera control demonstration.

**Demonstrates**:
- Perspective vs Orthographic projection
- Camera orbit controls
- Keyboard input handling
- Camera positioning
- Exposure settings

**Run**:
```bash
cd electron
./out/Debug/Electron ../examples/06-camera-controls.js
```

**Controls**:
- `P` - Toggle projection mode
- `←` `→` - Orbit camera
- `↑` `↓` - Adjust height
- `+` `-` - Zoom in/out
- `R` - Reset camera

---

### 07 - Performance Test ⭐ NEW
**File**: `07-performance-test.js`
**Difficulty**: Advanced

Stress test with many objects to measure performance.

**Demonstrates**:
- High object count rendering
- FPS monitoring
- Performance statistics
- Frame time analysis
- Memory efficiency

**Run**:
```bash
cd electron
./out/Debug/Electron ../examples/07-performance-test.js
```

**Features**:
- 100 animated objects (configurable)
- Real-time FPS tracking
- Min/Max/Average FPS
- Frame time measurement
- Performance statistics

---

### 08 - API Test Suite ⭐ NEW
**File**: `08-api-test-suite.js`
**Difficulty**: Advanced

Comprehensive test of all API features.

**Demonstrates**:
- Geometry builders testing
- Material builders testing
- Buffer builders testing
- Entity management testing
- Utility functions testing
- Filament API testing

**Run**:
```bash
cd electron
./out/Debug/Electron ../examples/08-api-test-suite.js
```

**Tests**:
- 25+ automated tests
- Full API coverage
- Visual test results
- Success/failure reporting

---

## Example Structure

Each example follows this structure:

```javascript
// 1. Imports
const { app, BrowserWindow } = require('electron');
const { filament } = require('electron');

// 2. State variables
let engine, renderer, scene, view, camera, swapChain;

// 3. Window creation
function createWindow() {
  // Create BrowserWindow
  // Load HTML UI
  // Initialize Filament
}

// 4. Filament initialization
function initFilament() {
  // Create engine
  // Create renderer, scene, view, camera
  // Create swap chain
  // Configure view and camera
}

// 5. Scene creation
function createScene() {
  // Create geometry
  // Create materials
  // Create entities
  // Add to scene
}

// 6. Render loop
function startRenderLoop() {
  // Update animations
  // Render frame
  // Update UI
}

// 7. Cleanup
function cleanupFilament() {
  // Destroy resources
  // Destroy engine
}

// 8. App lifecycle
app.whenReady().then(createWindow);
```

---

## Running Examples

### Prerequisites
1. Build Filament and Electron (see [BUILD_NOW.md](../../docs/archive/BUILD_NOW.md))
2. Verify tests pass: `./out/Debug/Electron ../test-filament-basic.js`

### Run an Example
```bash
cd electron
./out/Debug/Electron ../examples/01-hello-triangle.js
```

### Expected Behavior
- Window opens with 3D rendering
- FPS counter displays in UI
- Objects animate smoothly
- No crashes or errors
- Clean shutdown on close

---

## Porting Guide

### How to Port a Filament Sample

1. **Read the C++ sample**
   ```bash
   cat filament/samples/hellotriangle.cpp
   ```

2. **Identify key components**
   - Geometry creation
   - Material setup
   - Light sources
   - Camera configuration
   - Animation logic

3. **Map C++ to JavaScript**
   ```cpp
   // C++
   auto* vb = VertexBuffer::Builder()
       .vertexCount(3)
       .build(*engine);
   ```
   ```javascript
   // JavaScript
   const vb = engine.createVertexBuffer({
     vertexCount: 3
   });
   ```

4. **Use helper libraries**
   - `filament-geometry.ts` - Geometry builders
   - `filament-utils.ts` - Math utilities
   - `filament-entity.ts` - Entity management
   - `filament-material-builder.ts` - Material creation

5. **Create UI**
   - Use HTML/CSS for overlay
   - Display FPS and parameters
   - Show example information

6. **Test thoroughly**
   - Verify rendering
   - Check performance
   - Test window resize
   - Verify cleanup

---

## Example Comparison

### C++ vs JavaScript

**C++ (hellotriangle.cpp)**:
```cpp
auto* vb = VertexBuffer::Builder()
    .vertexCount(3)
    .bufferCount(1)
    .attribute(VertexAttribute::POSITION, 0,
               VertexBuffer::AttributeType::FLOAT2, 0, 12)
    .attribute(VertexAttribute::COLOR, 0,
               VertexBuffer::AttributeType::UBYTE4, 8, 12)
    .normalized(VertexAttribute::COLOR)
    .build(*engine);

vb->setBufferAt(*engine, 0,
    VertexBuffer::BufferDescriptor(TRIANGLE_VERTICES, 36, nullptr));
```

**JavaScript (01-hello-triangle.js)**:
```javascript
const vb = engine.createVertexBuffer({
  vertexCount: 3,
  attributes: [
    {
      attribute: 'position',
      type: 'float2',
      offset: 0,
      stride: 12
    },
    {
      attribute: 'color',
      type: 'ubyte4',
      offset: 8,
      stride: 12,
      normalized: true
    }
  ]
});

vb.setBufferAt(0, vertexData);
```

---

## TODO Examples

### Planned Ports

- [ ] **04 - Multiple Windows** - Multiple rendering windows
- [ ] **05 - Shadow Test** - Shadow mapping
- [ ] **06 - Normal Mapping** - Normal map textures
- [ ] **07 - Skinning** - Skeletal animation
- [ ] **08 - Morphing** - Morph targets
- [ ] **09 - glTF Viewer** - Load glTF models
- [ ] **10 - IBL** - Image-based lighting
- [ ] **11 - Depth Testing** - Depth buffer usage
- [ ] **12 - Point Sprites** - Particle systems

### Advanced Examples

- [ ] **Custom Shaders** - Write custom materials
- [ ] **Post-Processing** - Screen-space effects
- [ ] **Instancing** - Render many objects efficiently
- [ ] **Compute Shaders** - GPU computation
- [ ] **VR/AR** - Stereo rendering

---

## Contributing

To add a new example:

1. Choose a Filament sample to port
2. Create `XX-example-name.js` in this directory
3. Follow the example structure above
4. Add documentation to this README
5. Test thoroughly
6. Submit PR

---

## Resources

### Filament Samples
- **Source**: `filament/samples/`
- **Documentation**: https://google.github.io/filament/

### Our Integration
- **API Guide**: [JAVASCRIPT_API_GUIDE.md](../../docs/JAVASCRIPT_API_GUIDE.md)
- **Entity System**: [ENTITY_SYSTEM_GUIDE.md](../../docs/ENTITY_SYSTEM_GUIDE.md)
- **Utilities**: [UTILITIES_COMPLETE.md](../../docs/archive/UTILITIES_COMPLETE.md)

### External Resources
- **Filament**: https://github.com/google/filament
- **Filament Docs**: https://google.github.io/filament/
- **PBR Guide**: https://learnopengl.com/PBR/Theory

---

## Notes

### Current Limitations

Some features require additional implementation:
- **Material compilation** - Need matc tool integration
- **Texture loading** - Need image loader
- **glTF loading** - Need glTF parser
- **IBL** - Need environment map loader
- **Shadows** - Need shadow map setup

These will be added in future updates.

### Performance

Expected performance:
- **FPS**: 60 (vsync)
- **Frame time**: ~16ms
- **Memory**: ~50-100MB base + geometry
- **CPU**: Low (mostly GPU-bound)

---

**Last Updated**: April 16, 2026
**Examples**: 3 ported, 12+ planned
**Status**: Ready to run after build
