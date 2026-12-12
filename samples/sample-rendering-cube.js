#!/usr/bin/env node
/**
 * Complete Rendering Cube Sample
 * Demonstrates full Filament rendering pipeline with geometry, materials, and animation
 */

const fs = require("fs");
const path = require("path");
const { app, BrowserWindow } = require("electron");

let mainWindow = null;
let engine = null;
let renderer = null;
let scene = null;
let view = null;
let camera = null;
let swapChain = null;

// Animation state
let rotationY = 0;
let startTime = Date.now();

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
    startRenderLoop();
  });

  mainWindow.on("closed", () => {
    stopRenderLoop();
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
  console.log("=== Initializing Filament ===");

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

    // Step 7: Create cube geometry
    createCubeGeometry();

    console.log("=== Filament initialization complete ===");
  } catch (error) {
    console.error("Failed to initialize Filament:", error);
    app.quit();
  }
}

let cubeEntity = null;

function createCubeGeometry() {
  console.log("\n--- Creating Cube Geometry ---");

  // Cube vertex data: position, normal, texcoord
  const vertices = new Float32Array([
    // Front face (positions, normals, texcoords)
    -0.5,
    -0.5,
    0.5,
    0,
    0,
    1,
    0,
    0, // bottom-left
    0.5,
    -0.5,
    0.5,
    0,
    0,
    1,
    1,
    0, // bottom-right
    0.5,
    0.5,
    0.5,
    0,
    0,
    1,
    1,
    1, // top-right
    -0.5,
    0.5,
    0.5,
    0,
    0,
    1,
    0,
    1, // top-left

    // Back face
    -0.5,
    -0.5,
    -0.5,
    0,
    0,
    -1,
    0,
    0,
    0.5,
    -0.5,
    -0.5,
    0,
    0,
    -1,
    1,
    0,
    0.5,
    0.5,
    -0.5,
    0,
    0,
    -1,
    1,
    1,
    -0.5,
    0.5,
    -0.5,
    0,
    0,
    -1,
    0,
    1,

    // Top face
    -0.5,
    0.5,
    -0.5,
    0,
    1,
    0,
    0,
    0,
    0.5,
    0.5,
    -0.5,
    0,
    1,
    0,
    1,
    0,
    0.5,
    0.5,
    0.5,
    0,
    1,
    0,
    1,
    1,
    -0.5,
    0.5,
    0.5,
    0,
    1,
    0,
    0,
    1,

    // Bottom face
    -0.5,
    -0.5,
    -0.5,
    0,
    -1,
    0,
    0,
    0,
    0.5,
    -0.5,
    -0.5,
    0,
    -1,
    0,
    1,
    0,
    0.5,
    -0.5,
    0.5,
    0,
    -1,
    0,
    1,
    1,
    -0.5,
    -0.5,
    0.5,
    0,
    -1,
    0,
    0,
    1,

    // Right face
    0.5,
    -0.5,
    -0.5,
    1,
    0,
    0,
    0,
    0,
    0.5,
    0.5,
    -0.5,
    1,
    0,
    0,
    1,
    0,
    0.5,
    0.5,
    0.5,
    1,
    0,
    0,
    1,
    1,
    0.5,
    -0.5,
    0.5,
    1,
    0,
    0,
    0,
    1,

    // Left face
    -0.5,
    -0.5,
    -0.5,
    -1,
    0,
    0,
    0,
    0,
    -0.5,
    0.5,
    -0.5,
    -1,
    0,
    0,
    1,
    0,
    -0.5,
    0.5,
    0.5,
    -1,
    0,
    0,
    1,
    1,
    -0.5,
    -0.5,
    0.5,
    -1,
    0,
    0,
    0,
    1,
  ]);

  // Index data (triangles)
  const indices = new Uint32Array([
    // Front face
    0, 1, 2, 0, 2, 3,
    // Back face
    4, 6, 5, 4, 7, 6,
    // Top face
    8, 10, 9, 8, 11, 10,
    // Bottom face
    12, 14, 13, 12, 15, 14,
    // Right face
    16, 18, 17, 16, 19, 18,
    // Left face
    20, 22, 21, 20, 23, 22,
  ]);

  console.log(
    `Vertices: ${vertices.length / 8} corners × 8 components = ${vertices.length} floats`,
  );
  console.log(
    `Indices: ${indices.length} indices (${indices.length / 3} triangles)`,
  );

  // Step 1: Create vertex buffer
  // Each vertex has: position(3) + normal(3) + texcoord(2) = 8 floats = 32 bytes stride
  const vertexBuffer = engine.createVertexBuffer({
    vertexCount: 24,
    attributes: [
      { name: "position", type: "float3", offset: 0, stride: 32 },
      { name: "normal", type: "float3", offset: 12, stride: 32 },
      { name: "uv0", type: "float2", offset: 24, stride: 32 },
    ],
    data: vertices,
  });
  console.log("✓ Vertex buffer created");

  // Step 2: Create index buffer
  const indexBuffer = engine.createIndexBuffer({
    indexCount: 36,
    indexType: "uint32",
    data: indices,
  });
  console.log("✓ Index buffer created");

  // Step 3: Load pre-compiled .filamat material (or fall back to default material)
  let materialInstance = null;
  const filamatPath = path.join(
    path.resolve(__dirname, ".."),
    "filament/install/share/filament/defaultMaterial.filamat",
  );
  if (fs.existsSync(filamatPath)) {
    const material = engine.createMaterial(fs.readFileSync(filamatPath));
    materialInstance = material.createInstance();
    console.log("✓ Pre-compiled material and instance loaded");
  } else {
    materialInstance = engine.getDefaultMaterial();
    console.log("✓ Default material obtained");
  }

  // Step 4: Build renderable using the simplified API
  cubeEntity = engine.buildRenderable({
    vertexBuffer: vertexBuffer,
    indexBuffer: indexBuffer,
    materialInstance: materialInstance,
    indexCount: 36,
  });
  console.log(`✓ Renderable built, entity ID: ${cubeEntity}`);

  // Step 5: Add entity to scene
  if (cubeEntity > 0) {
    scene.addEntity(cubeEntity);
    console.log("✓ Entity added to scene");
  }
}

let renderLoopId = null;

function startRenderLoop() {
  console.log("\n--- Starting Render Loop ---");

  function render() {
    try {
      // Calculate elapsed time for animation
      const elapsed = (Date.now() - startTime) / 1000; // seconds
      rotationY = (elapsed * 45 * Math.PI) / 180; // 45 degrees/sec in radians
      if (engine && !engine.isDestroyed && cubeEntity > 0) {
        engine.getTransformManager().setRotation(cubeEntity, [0, rotationY, 0]);
      }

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

function stopRenderLoop() {
  if (renderLoopId) {
    clearTimeout(renderLoopId);
    renderLoopId = null;
  }
}

function cleanupFilament() {
  console.log("\n--- Cleaning Up ---");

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
  console.log("=== Complete Rendering Cube Sample ===\n");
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
  stopRenderLoop();
  cleanupFilament();
});
