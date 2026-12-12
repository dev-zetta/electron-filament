#!/usr/bin/env node
/**
 * Sample with Pre-Compiled Material - Filament + Electron Integration
 *
 * This sample demonstrates loading a pre-compiled .filamat material file
 * and using it for rendering. This is the CORRECT way to use Filament's
 * material system.
 *
 * The triangle.filamat material is a simple unlit material that renders
 * geometry with a solid color - perfect for testing basic rendering.
 */

const fs = require("fs");
const path = require("path");
const { app, BrowserWindow } = require("electron");

// Global references
let mainWindow = null;
let engine = null;
let renderer = null;
let scene = null;
let view = null;
let camera = null;
let swapChain = null;
let cubeEntity = null;
let renderLoopId = null;

/**
 * Create the main Electron window
 */
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    title: "Filament + Electron - With Material",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  // Load HTML with status display
  mainWindow.loadURL(
    'data:text/html,<html><head><title>Filament With Material</title></head><body style="margin:0;background:#1a1a2e"><div id="status" style="position:absolute;top:10px;left:10px;color:#4af;font-family:monospace;font-size:12px;z-index:1000">Loading material...</div></body></html>',
  );

  mainWindow.webContents.once("did-finish-load", () => {
    initFilament();
  });

  mainWindow.on("closed", () => {
    stopRenderLoop();
    cleanupFilament();
    mainWindow = null;
  });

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

/**
 * Update status display
 */
function updateStatus(message) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    const safeMsg = JSON.stringify(String(message));
    mainWindow.webContents
      .executeJavaScript(
        `
      const status = document.getElementById('status');
      if (status) status.textContent = ${safeMsg};
    `,
      )
      .catch(() => {});
  }
}

/**
 * Initialize Filament with pre-compiled material
 */
function initFilament() {
  console.log("╔═══════════════════════════════════════════╗");
  console.log("║   Filament + Electron - With Material     ║");
  console.log("╚═══════════════════════════════════════════╝\n");

  try {
    // Step 1: Create Engine
    console.log("[1/7] Creating Filament engine...");
    engine = require("electron").filament.createEngine({
      backend: "opengl",
      featureLevel: 1,
    });
    if (!engine || engine.isDestroyed) {
      throw new Error("Failed to create engine");
    }
    console.log("      ✓ Engine created\n");

    // Step 2: Create Renderer
    console.log("[2/7] Creating renderer...");
    renderer = engine.createRenderer();
    if (!renderer) throw new Error("Failed to create renderer");
    console.log("      ✓ Renderer created\n");

    // Step 3: Create Scene
    console.log("[3/7] Creating scene...");
    scene = engine.createScene();
    if (!scene) throw new Error("Failed to create scene");
    console.log("      ✓ Scene created\n");

    // Step 4: Create View
    console.log("[4/7] Creating view...");
    view = engine.createView();
    if (!view) throw new Error("Failed to create view");
    console.log("      ✓ View created\n");

    // Step 5: Create Camera
    console.log("[5/7] Creating camera...");
    camera = engine.createCamera();
    if (!camera) throw new Error("Failed to create camera");
    console.log("      ✓ Camera created\n");

    // Step 6: Create SwapChain
    console.log("[6/7] Creating swap chain...");
    swapChain = engine.createSwapChain(mainWindow);
    if (!swapChain) throw new Error("Failed to create swap chain");
    console.log("      ✓ Swap chain created\n");

    // Configure View and Camera
    const bounds = mainWindow.getContentBounds();
    const width = Math.max(1, bounds.width);
    const height = Math.max(1, bounds.height);
    view.setScene(scene);
    view.setCamera(camera);
    view.setViewport(0, 0, width, height);
    camera.setProjection(45, width / height, 0.1, 100);
    camera.lookAt([0, 0, 8], [0, 0, 0], [0, 1, 0]);
    console.log("      ✓ View and camera configured\n");

    // Step 7: Load pre-compiled material and create geometry
    console.log("[7/7] Loading material and creating geometry...");
    loadMaterialAndCreateGeometry();

    console.log("\n╔═══════════════════════════════════════════╗");
    console.log("║              SUCCESS!                     ║");
    console.log("╚═══════════════════════════════════════════╝\n");

    updateStatus("Rendering with pre-compiled material!");

    startRenderLoop();
  } catch (error) {
    console.error("\n❌ FAILED:", error.message);
    console.error(error.stack);
    updateStatus("ERROR: " + error.message);
    app.quit();
  }
}

/**
 * Load pre-compiled material from .filamat file and create geometry
 */
function loadMaterialAndCreateGeometry() {
  // Path to the installed pre-compiled material matching current MATERIAL_VERSION
  const rootDir = path.resolve(__dirname, "..");
  const installedMat = path.join(
    rootDir,
    "filament/install/share/filament/defaultMaterial.filamat",
  );
  const materialPath = fs.existsSync(installedMat)
    ? installedMat
    : path.join(rootDir, "materials/unlit_color.filamat");

  console.log(`      Loading material from: ${materialPath}`);

  // Read the .filamat file as binary data
  const materialBuffer = fs.readFileSync(materialPath);
  console.log(`      Material size: ${materialBuffer.length} bytes`);

  // Create material from the binary buffer
  const material = engine.createMaterial(materialBuffer);
  if (!material) {
    throw new Error("Failed to create material from file");
  }
  console.log("      ✓ Material loaded");

  // Create a material instance
  const materialInstance = material.createInstance();
  if (!materialInstance) {
    throw new Error("Failed to create material instance");
  }
  console.log("      ✓ Material instance created");

  // Create simple triangle geometry
  console.log("\n      Creating triangle geometry...");

  // Triangle vertices with proper attributes for the material
  // The triangle.filamat material expects: position, tangents, uv0
  const vertices = new Float32Array([
    // Vertex 0: position(3) + tangents(4) + uv(2) = 9 floats
    0.0,
    0.5,
    0.0, // position
    0.0,
    0.0,
    0.0,
    1.0, // tangents (identity quaternion)
    0.5,
    0.0, // uv

    // Vertex 1
    -0.5,
    -0.5,
    0.0, // position
    0.0,
    0.0,
    0.0,
    1.0, // tangents
    0.0,
    0.5, // uv

    // Vertex 2
    0.5,
    -0.5,
    0.0, // position
    0.0,
    0.0,
    0.0,
    1.0, // tangents
    1.0,
    0.5, // uv
  ]);

  // Single triangle (3 indices)
  const indices = new Uint32Array([0, 1, 2]);

  console.log(
    `        Vertices: ${vertices.length / 9} vertex (${vertices.byteLength} bytes)`,
  );
  console.log(`        Indices: ${indices.length} index (1 triangle)`);

  // Create vertex buffer with attributes matching the material
  const vertexBuffer = engine.createVertexBuffer({
    vertexCount: 3,
    attributes: [
      {
        name: "position",
        type: "float3",
        offset: 0,
        stride: 36, // 9 floats × 4 bytes
      },
      {
        name: "tangents",
        type: "float4",
        offset: 12,
        stride: 36,
      },
      {
        name: "uv0",
        type: "float2",
        offset: 28,
        stride: 36,
      },
    ],
    data: vertices,
  });
  console.log("      ✓ Vertex buffer created");

  // Create index buffer
  const indexBuffer = engine.createIndexBuffer({
    indexCount: 3,
    type: "uint32",
    data: indices,
  });
  console.log("      ✓ Index buffer created");

  // Build renderable with the loaded material
  console.log("\n      Building renderable...");
  cubeEntity = engine.buildRenderable({
    vertexBuffer: vertexBuffer,
    indexBuffer: indexBuffer,
    materialInstance: materialInstance,
    indexCount: 3,
  });

  if (cubeEntity > 0) {
    console.log(
      `      ✓ Renderable built successfully! Entity ID: ${cubeEntity}`,
    );
    scene.addEntity(cubeEntity);
    console.log("      ✓ Entity added to scene");
    console.log("\n🎉 RENDERING COMPLETE - GEOMETRY SHOULD BE VISIBLE!\n");
  } else {
    console.log("      ⚠ Renderable creation returned invalid entity ID");
  }
}

/**
 * Start render loop
 */
function startRenderLoop() {
  console.log("─".repeat(50));
  console.log("Starting render loop...\n");

  function render() {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (!engine || engine.isDestroyed) return;

    if (renderer && swapChain && renderer.beginFrame(swapChain)) {
      if (view) renderer.render(view);
      renderer.endFrame();
    }

    if (mainWindow && !mainWindow.isDestroyed()) {
      renderLoopId = setTimeout(render, 16);
    }
  }

  render();
}

/**
 * Stop render loop
 */
function stopRenderLoop() {
  if (renderLoopId) {
    clearTimeout(renderLoopId);
    renderLoopId = null;
  }
}

/**
 * Cleanup
 */
function cleanupFilament() {
  console.log("\nCleaning up...");
  stopRenderLoop();

  if (engine && !engine.isDestroyed) {
    engine.destroy();
    console.log("✓ Engine destroyed");
  }

  engine = renderer = scene = view = camera = swapChain = cubeEntity = null;
}

// App lifecycle
app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  stopRenderLoop();
  cleanupFilament();
});
