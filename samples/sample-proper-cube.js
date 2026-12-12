#!/usr/bin/env node
/**
 * Proper Cube Sample - Filament + Electron Integration
 *
 * This sample demonstrates a PROPERLY CONFIGURED vertex buffer that matches
 * Filament's default material expected attributes:
 *
 * 1. POSITION (float3) - Vertex position in object space
 * 2. TANGENTS (float4) - Quaternion encoding normal + tangent space
 * 3. UV0 (float2) - Texture coordinates
 *
 * Total stride: 36 bytes per vertex (12 + 16 + 8)
 *
 * The quaternion in TANGENTS encodes the transformation from object space
 * to tangent space, allowing proper normal mapping and lighting calculations.
 */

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
 * Create quaternion from face normal for proper tangent space encoding
 *
 * Filament expects a quaternion that encodes the orientation of each vertex's
 * tangent space. For a simple cube without normal mapping, we can use quaternions
 * that represent the rotation from the default up direction (+Y) to the face normal.
 *
 * @param {number[]} normal - Face normal [x, y, z]
 * @returns {number[]} Quaternion [x, y, z, w]
 */
function createQuaternionFromNormal(normal) {
  const [nx, ny, nz] = normal;

  // Default up direction
  const up = [0, 1, 0];

  // Calculate axis of rotation (cross product of up and normal)
  const axis = [
    up[1] * nz - up[2] * ny,
    up[2] * nx - up[0] * nz,
    up[0] * ny - up[1] * nx,
  ];

  // Calculate angle between up and normal (dot product)
  const dot = up[0] * nx + up[1] * ny + up[2] * nz;
  const angle = Math.acos(Math.max(-1, Math.min(1, dot)));

  // Normalize axis
  const len = Math.sqrt(
    axis[0] * axis[0] + axis[1] * axis[1] + axis[2] * axis[2],
  );
  if (len < 0.0001) {
    // Normals are parallel, return identity or 180-degree rotation
    return dot > 0 ? [0, 0, 0, 1] : [1, 0, 0, 0];
  }
  axis[0] /= len;
  axis[1] /= len;
  axis[2] /= len;

  // Convert axis-angle to quaternion
  const halfAngle = angle / 2;
  const sinHalf = Math.sin(halfAngle);

  return [
    axis[0] * sinHalf,
    axis[1] * sinHalf,
    axis[2] * sinHalf,
    Math.cos(halfAngle),
  ];
}

/**
 * Create the main Electron window
 */
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    title: "Filament + Electron - Proper Cube",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  // Load HTML with status display
  mainWindow.loadURL(
    'data:text/html,<html><head><title>Filament Proper Cube</title></head><body style="margin:0;background:#1a1a2e"><div id="status" style="position:absolute;top:10px;left:10px;color:#4af;font-family:monospace;font-size:12px;z-index:1000">Initializing...</div></body></html>',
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
 * Initialize Filament with properly configured vertex buffers
 */
function initFilament() {
  console.log("╔═══════════════════════════════════════════╗");
  console.log("║   Filament + Electron - Proper Cube       ║");
  console.log("║   (With Correct Vertex Attributes)         ║");
  console.log("╚═══════════════════════════════════════════╝\n");

  try {
    // Step 1: Create Engine
    console.log("[1/6] Creating Filament engine...");
    engine = require("electron").filament.createEngine({
      backend: "opengl",
      featureLevel: 1,
    });
    if (!engine || engine.isDestroyed) {
      throw new Error("Failed to create engine");
    }
    console.log("      ✓ Engine created\n");

    // Step 2: Create Renderer
    console.log("[2/6] Creating renderer...");
    renderer = engine.createRenderer();
    if (!renderer) throw new Error("Failed to create renderer");
    console.log("      ✓ Renderer created\n");

    // Step 3: Create Scene
    console.log("[3/6] Creating scene...");
    scene = engine.createScene();
    if (!scene) throw new Error("Failed to create scene");
    console.log("      ✓ Scene created\n");

    // Step 4: Create View
    console.log("[4/6] Creating view...");
    view = engine.createView();
    if (!view) throw new Error("Failed to create view");
    console.log("      ✓ View created\n");

    // Step 5: Create Camera
    console.log("[5/6] Creating camera...");
    camera = engine.createCamera();
    if (!camera) throw new Error("Failed to create camera");
    console.log("      ✓ Camera created\n");

    // Step 6: Create SwapChain
    console.log("[6/6] Creating swap chain...");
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

    // Create properly configured cube geometry
    createProperCubeGeometry();

    console.log("\n╔═══════════════════════════════════════════╗");
    console.log("║              SUCCESS!                     ║");
    console.log("╚═══════════════════════════════════════════╝\n");

    updateStatus("Rendering active - cube should be visible!");

    startRenderLoop();
  } catch (error) {
    console.error("\n❌ FAILED:", error.message);
    console.error(error.stack);
    updateStatus("ERROR: " + error.message);
    app.quit();
  }
}

/**
 * Create cube geometry with PROPER vertex attributes matching Filament's default material
 *
 * Vertex Layout (36 bytes per vertex):
 * - POSITION: float3 (bytes 0-11)   - x, y, z position
 * - TANGENTS: float4 (bytes 12-27)  - quaternion encoding normal/tangent space
 * - UV0:      float2 (bytes 28-35)  - u, v texture coordinates
 */
function createProperCubeGeometry() {
  console.log("─".repeat(50));
  console.log(
    "Creating PROPER vertex buffer with Filament-compatible attributes",
  );
  console.log("─".repeat(50));

  // Define cube faces with their normals
  const faces = [
    {
      name: "Front",
      normal: [0, 0, 1],
      uv: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    },
    {
      name: "Back",
      normal: [0, 0, -1],
      uv: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    },
    {
      name: "Top",
      normal: [0, 1, 0],
      uv: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    },
    {
      name: "Bottom",
      normal: [0, -1, 0],
      uv: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    },
    {
      name: "Right",
      normal: [1, 0, 0],
      uv: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    },
    {
      name: "Left",
      normal: [-1, 0, 0],
      uv: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    },
  ];

  // Calculate quaternions for each face
  const faceQuaternions = faces.map((face) =>
    createQuaternionFromNormal(face.normal),
  );

  // Build vertex data
  // Each vertex: position(3) + tangents(4) + uv(2) = 9 floats = 36 bytes
  const vertexData = [];
  const indices = [];

  faces.forEach((face, faceIndex) => {
    const quaternion = faceQuaternions[faceIndex];

    // Define face corners (relative to face center)
    const halfSize = 0.5;
    const corners = [];

    switch (faceIndex) {
      case 0: // Front (z = +0.5)
        corners.push([-halfSize, -halfSize, halfSize]);
        corners.push([halfSize, -halfSize, halfSize]);
        corners.push([halfSize, halfSize, halfSize]);
        corners.push([-halfSize, halfSize, halfSize]);
        break;
      case 1: // Back (z = -0.5)
        corners.push([-halfSize, -halfSize, -halfSize]);
        corners.push([halfSize, -halfSize, -halfSize]);
        corners.push([halfSize, halfSize, -halfSize]);
        corners.push([-halfSize, halfSize, -halfSize]);
        break;
      case 2: // Top (y = +0.5)
        corners.push([-halfSize, halfSize, -halfSize]);
        corners.push([halfSize, halfSize, -halfSize]);
        corners.push([halfSize, halfSize, halfSize]);
        corners.push([-halfSize, halfSize, halfSize]);
        break;
      case 3: // Bottom (y = -0.5)
        corners.push([-halfSize, -halfSize, -halfSize]);
        corners.push([halfSize, -halfSize, -halfSize]);
        corners.push([halfSize, -halfSize, halfSize]);
        corners.push([-halfSize, -halfSize, halfSize]);
        break;
      case 4: // Right (x = +0.5)
        corners.push([halfSize, -halfSize, -halfSize]);
        corners.push([halfSize, halfSize, -halfSize]);
        corners.push([halfSize, halfSize, halfSize]);
        corners.push([halfSize, -halfSize, halfSize]);
        break;
      case 5: // Left (x = -0.5)
        corners.push([-halfSize, -halfSize, -halfSize]);
        corners.push([-halfSize, halfSize, -halfSize]);
        corners.push([-halfSize, halfSize, halfSize]);
        corners.push([-halfSize, -halfSize, halfSize]);
        break;
    }

    // Add vertices for this face
    const startVertex = vertexData.length / 9;
    corners.forEach((pos, cornerIndex) => {
      const [u, v] = face.uv[cornerIndex];

      // POSITION (float3) - bytes 0-11
      vertexData.push(pos[0], pos[1], pos[2]);

      // TANGENTS (float4 quaternion) - bytes 12-27
      vertexData.push(
        quaternion[0],
        quaternion[1],
        quaternion[2],
        quaternion[3],
      );

      // UV0 (float2) - bytes 28-35
      vertexData.push(u, v);
    });

    // Add indices for two triangles per face
    const base = startVertex;
    indices.push(base + 0, base + 1, base + 2);
    indices.push(base + 0, base + 2, base + 3);
  });

  // Create Float32Array from vertex data
  const vertices = new Float32Array(vertexData);
  const indexBuffer = new Uint32Array(indices);

  console.log(`\nVertex Buffer Configuration:`);
  console.log(
    `  Total vertices: ${vertices.length / 9} (24 corners × 1 face each)`,
  );
  console.log(`  Bytes per vertex: 36 (position:12 + tangents:16 + uv:8)`);
  console.log(`  Total size: ${vertices.byteLength} bytes`);
  console.log(`\nAttribute Layout:`);
  console.log(`  POSITION: offset=0,   type=float3,  stride=36`);
  console.log(`  TANGENTS: offset=12,  type=float4,  stride=36`);
  console.log(`  UV0:      offset=28,  type=float2,  stride=36`);
  console.log(`\nIndex Buffer:`);
  console.log(
    `  Total indices: ${indexBuffer.length} (${indexBuffer.length / 3} triangles)`,
  );

  // Create vertex buffer with PROPER attributes matching Filament's expectations
  const vertexBuffer = engine.createVertexBuffer({
    vertexCount: 24,
    attributes: [
      {
        name: "position", // Filament VertexAttribute::POSITION
        type: "float3",
        offset: 0,
        stride: 36,
      },
      {
        name: "tangents", // Filament VertexAttribute::TANGENTS (quaternion)
        type: "float4",
        offset: 12,
        stride: 36,
      },
      {
        name: "uv0", // Filament VertexAttribute::UV0
        type: "float2",
        offset: 28,
        stride: 36,
      },
    ],
    data: vertices,
  });
  console.log("\n✓ Vertex buffer created with proper attributes");

  // Create index buffer
  const indexBufferObj = engine.createIndexBuffer({
    indexCount: 36,
    type: "uint32",
    data: indexBuffer,
  });
  console.log("✓ Index buffer created");

  // Get default material instance
  const materialInstance = engine.getDefaultMaterial();
  console.log("✓ Default material obtained");

  // Build renderable
  console.log("\nBuilding renderable...");
  cubeEntity = engine.buildRenderable({
    vertexBuffer: vertexBuffer,
    indexBuffer: indexBufferObj,
    materialInstance: materialInstance,
    indexCount: 36,
  });

  if (cubeEntity > 0) {
    console.log(`✓ Renderable built successfully! Entity ID: ${cubeEntity}`);
    scene.addEntity(cubeEntity);
    console.log("✓ Entity added to scene");
    console.log("\n🎉 THE CUBE SHOULD NOW BE VISIBLE!\n");
  } else {
    console.log("⚠ Renderable creation returned invalid entity ID");
    console.log("   This may indicate a material/attribute mismatch.");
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
