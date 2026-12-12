#!/usr/bin/env node
/**
 * Hello Triangle - Filament + Electron Example
 *
 * Port of Filament's hellotriangle.cpp sample
 * Renders a spinning colored triangle
 *
 * This is the most basic Filament example demonstrating:
 * - Engine initialization
 * - Vertex and index buffer creation
 * - Material creation
 * - Renderable entity
 * - Camera setup
 * - Animation loop
 */

const { app, BrowserWindow } = require('electron');
const path = require('path');

// Import Filament API
const { filament } = require('electron');

let mainWindow = null;
let engine = null;
let renderer = null;
let scene = null;
let view = null;
let camera = null;
let swapChain = null;

// Geometry data
let vertexBuffer = null;
let indexBuffer = null;
let material = null;
let triangleEntity = null;

// Animation state
let startTime = Date.now();

// Triangle vertices (position + color)
// Position: 2 floats (x, y)
// Color: 4 bytes (RGBA)
const TRIANGLE_VERTICES = new Float32Array([
  // Vertex 1: (1, 0) - Red
  1.0, 0.0,
  // Color as float representation of 0xffff0000 (red)

  // Vertex 2: (cos(120°), sin(120°)) - Green
  Math.cos(Math.PI * 2 / 3), Math.sin(Math.PI * 2 / 3),

  // Vertex 3: (cos(240°), sin(240°)) - Blue
  Math.cos(Math.PI * 4 / 3), Math.sin(Math.PI * 4 / 3)
]);

// Vertex colors (separate for clarity)
const TRIANGLE_COLORS = new Uint8Array([
  255, 0, 0, 255,    // Red
  0, 255, 0, 255,    // Green
  0, 0, 255, 255     // Blue
]);

// Triangle indices
const TRIANGLE_INDICES = new Uint16Array([0, 1, 2]);

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    title: 'Hello Triangle - Filament',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  // Canvas-based page for compositing Filament output
  mainWindow.loadURL(`data:text/html,
    <html>
      <head>
        <style>
          body { margin: 0; background: #000; overflow: hidden; }
          canvas { display: block; width: 100vw; height: 100vh; }
          #info {
            position: absolute; top: 10px; left: 10px;
            background: rgba(0,0,0,0.7); color: #fff;
            padding: 10px; border-radius: 6px; font: 13px sans-serif;
            pointer-events: none;
          }
          h3 { margin: 0 0 6px; color: #00d4ff; }
        </style>
      </head>
      <body>
        <canvas id="c" width="800" height="600"></canvas>
        <div id="info"><h3>🔺 Hello Triangle</h3><div>Filament via composition</div></div>
        <script>
          const canvas = document.getElementById('c');
          const ctx = canvas.getContext('2d');
          // Receive pixel data from main process via title hack or postMessage
          window._updateFrame = function(data, w, h) {
            const img = new ImageData(new Uint8ClampedArray(data), w, h);
            ctx.putImageData(img, 0, 0);
          };
        </script>
      </body>
    </html>
  `);

  mainWindow.webContents.on('did-finish-load', () => {
    initFilament();
    startRenderLoop();
  });

  mainWindow.on('closed', () => {
    stopRenderLoop();
    cleanupFilament();
    mainWindow = null;
  });
}

function initFilament() {
  try {
    console.log('Initializing Filament...');
    console.log('filament object:', filament);
    console.log('filament type:', typeof filament);
    console.log('filament keys:', Object.keys(filament));
    console.log('filament.createEngine:', filament.createEngine);

    // Create engine
    engine = filament.createEngine({
      backend: 'vulkan',
      featureLevel: 0  // FEATURE_LEVEL_0 like the C++ sample
    });

    // Create renderer
    renderer = engine.createRenderer();

    // Create scene
    scene = engine.createScene();

    // Create view
    view = engine.createView();

    // Create camera
    camera = engine.createCamera();

    // Create swap chain (headless - renders offscreen, composited via canvas)
    const { width, height } = mainWindow.getBounds();
    swapChain = engine.createHeadlessSwapChain(width, height);

    // Configure view
    view.setScene(scene);
    view.setCamera(camera);
    view.setViewport(0, 0, width, height);
    view.setPostProcessingEnabled(false);

    // Set up skybox (dark blue background)
    // TODO: Add skybox support
    // For now, the background will be black

    // Create geometry
    createTriangleGeometry();

    console.log('✓ Filament initialized');
  } catch (error) {
    console.error('Failed to initialize Filament:', error);
    app.quit();
  }
}

function createTriangleGeometry() {
  console.log('Creating triangle geometry...');

  // Create vertex buffer
  // Layout: position (float2) + color (ubyte4 normalized)
  vertexBuffer = engine.createVertexBuffer({
    vertexCount: 3,
    attributes: [
      {
        attribute: 'position',
        type: 'float2',
        offset: 0,
        stride: 12  // 8 bytes (float2) + 4 bytes (ubyte4)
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

  // Interleave position and color data
  const vertexData = new ArrayBuffer(36); // 3 vertices * 12 bytes
  const floatView = new Float32Array(vertexData);
  const byteView = new Uint8Array(vertexData);

  for (let i = 0; i < 3; i++) {
    // Position (2 floats)
    floatView[i * 3 + 0] = TRIANGLE_VERTICES[i * 2 + 0];
    floatView[i * 3 + 1] = TRIANGLE_VERTICES[i * 2 + 1];

    // Color (4 bytes)
    const colorOffset = i * 12 + 8;
    byteView[colorOffset + 0] = TRIANGLE_COLORS[i * 4 + 0];
    byteView[colorOffset + 1] = TRIANGLE_COLORS[i * 4 + 1];
    byteView[colorOffset + 2] = TRIANGLE_COLORS[i * 4 + 2];
    byteView[colorOffset + 3] = TRIANGLE_COLORS[i * 4 + 3];
  }

  // Upload vertex data
  vertexBuffer.setBufferAt(0, new Uint8Array(vertexData));

  // Create index buffer
  indexBuffer = engine.createIndexBuffer({
    indexCount: 3,
    indexType: 'uint16'
  });

  // Upload index data
  indexBuffer.setBuffer(TRIANGLE_INDICES);

  // Get default material instance
  const material = engine.getDefaultMaterial();
  const materialInstance = material.getDefaultInstance();

  // Build renderable entity with geometry attached
  triangleEntity = engine.buildRenderable({
    vertexBuffer,
    indexBuffer,
    materialInstance,
    indexCount: 3
  });

  // Add entity to scene
  scene.addEntity(triangleEntity);

  console.log('✓ Triangle geometry created');
}

let renderLoopId = null;

function startRenderLoop() {
  console.log('Starting render loop...');

  function render() {
    try {
      const now = (Date.now() - startTime) / 1000; // Time in seconds

      // Update camera projection (orthographic)
      if (!mainWindow || mainWindow.isDestroyed()) return;
      const { width, height } = mainWindow.getContentBounds();
      if (height <= 0) return;
      const aspect = width / height;
      const zoom = 1.5;

      camera.setProjectionOrtho(
        -aspect * zoom,  // left
        aspect * zoom,   // right
        -zoom,           // bottom
        zoom,            // top
        0,               // near
        1                // far
      );

      // Update triangle rotation
      // TODO: Use TransformManager to rotate the triangle
      // For now, rotation will be handled in the shader or skipped

      // Render frame and composite to canvas
      if (renderer && swapChain && view && !engine.isDestroyed) {
        if (renderer.beginFrame(swapChain)) {
          renderer.render(view);
          renderer.endFrame();
          console.log('frame rendered');
        }
      }
    } catch (error) {
      console.error('Render error:', error);
    }

    // Continue loop
    if (mainWindow && !mainWindow.isDestroyed()) {
      renderLoopId = setTimeout(render, 16); // ~60 FPS
    }
  }

  render();
}

function stopRenderLoop() {
  if (renderLoopId) {
    clearTimeout(renderLoopId);
    renderLoopId = null;
  }
}

function cleanupFilament() {
  console.log('Cleaning up Filament...');

  if (engine && !engine.isDestroyed) {
    engine.destroy();
  }

  engine = null;
  renderer = null;
  scene = null;
  view = null;
  camera = null;
  swapChain = null;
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
  stopRenderLoop();
  cleanupFilament();
});

console.log('Hello Triangle Example');
console.log('=====================');
console.log('Renders a spinning colored triangle');
console.log('Port of Filament hellotriangle.cpp sample');
console.log('');
