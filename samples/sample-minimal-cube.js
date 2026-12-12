#!/usr/bin/env node
/**
 * Minimal Cube Rendering Sample
 * Demonstrates basic Filament rendering with position-only vertices
 * Compatible with Filament's default material
 */

const { app, BrowserWindow } = require("electron");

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

  mainWindow.webContents.once("did-finish-load", () => {
    initFilament();
  });

  mainWindow.on("closed", () => {
    cleanupFilament();
    mainWindow = null;
  });

  // Handle window resize
  mainWindow.on("resize", () => {
    if (view && camera && mainWindow && !mainWindow.isDestroyed()) {
      const bounds = mainWindow.getContentBounds();
      const width = Math.max(1, bounds.width);
      const height = Math.max(1, bounds.height);
      view.setViewport(0, 0, width, height);
      camera.setProjection(45, width / height, 0.1, 100);
    }
  });
}

function initFilament() {
  console.log("=== Minimal Cube Rendering Sample ===\n");

  try {
    // Step 1: Create Filament engine
    engine = require("electron").filament.createEngine({
      backend: "opengl",
      featureLevel: 1,
    });
    console.log("✓ Engine created");

    // Step 2: Create renderer
    renderer = engine.createRenderer();
    console.log("✓ Renderer created");

    // Step 3: Create scene
    scene = engine.createScene();
    console.log("✓ Scene created");

    // Step 4: Create view
    view = engine.createView();
    console.log("✓ View created");

    // Step 5: Create camera
    camera = engine.createCamera();
    console.log("✓ Camera created");

    // Step 6: Create swap chain for window rendering
    swapChain = engine.createSwapChain(mainWindow);
    console.log("✓ Swap chain created");

    // Configure view
    const bounds = mainWindow.getContentBounds();
    const width = Math.max(1, bounds.width);
    const height = Math.max(1, bounds.height);
    view.setScene(scene);
    view.setCamera(camera);
    view.setViewport(0, 0, width, height);
    console.log("✓ View configured");

    // Configure camera - perspective projection
    camera.setProjection(45, width / height, 0.1, 100);
    camera.lookAt([0, 0, 8], [0, 0, 0], [0, 1, 0]);
    console.log("✓ Camera configured");

    // Step 7: Create cube geometry with position-only vertices
    createCubeGeometry();

    console.log("\n=== Filament initialization complete ===");
    console.log("Starting render loop...\n");

    // Start the render loop
    startRenderLoop();
  } catch (error) {
    console.error("Failed to initialize Filament:", error);
    app.quit();
  }
}

function createCubeGeometry() {
  console.log("--- Creating Cube Geometry (position-only) ---");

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
      { name: "position", type: "float3", offset: 0, stride: 12 },
    ],
    data: vertices,
  });
  console.log("✓ Vertex buffer created");

  // Create index buffer
  const indexBuffer = engine.createIndexBuffer({
    indexCount: 36,
    type: "uint32",
    data: indices,
  });
  console.log("✓ Index buffer created");

  // Get the default material (compatible with position-only vertices)
  const materialInstance = engine.getDefaultMaterial();
  console.log("✓ Default material obtained");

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
    console.log("✓ Entity added to scene");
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
      console.error("Render error:", error);
    }
  }

  render();
}

function cleanupFilament() {
  console.log("\n--- Cleaning Up ---");

  if (renderLoopId) {
    clearTimeout(renderLoopId);
    renderLoopId = null;
  }

  if (engine && !engine.isDestroyed) {
    engine.destroy();
    console.log("✓ Engine destroyed");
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

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", () => {
  cleanupFilament();
});
