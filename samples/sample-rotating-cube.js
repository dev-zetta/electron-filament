#!/usr/bin/env node
/**
 * Rotating Cube Sample
 * Demonstrates geometry builders and animation with Filament
 */

const { app, BrowserWindow, filament } = require("electron");
const { createCube } = require("electron/lib/browser/api/filament-geometry");
const {
  FPSCounter,
  degToRad,
} = require("electron/lib/browser/api/filament-utils");

let mainWindow = null;
let engine = null;
let renderer = null;
let scene = null;
let view = null;
let camera = null;
let swapChain = null;

// Animation state
let rotation = 0;
const fpsCounter = new FPSCounter();
let lastTime = Date.now();

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  mainWindow.loadURL(
    'data:text/html,<html><body style="margin:0;background:#1a1a1a"><div id="info" style="position:absolute;top:10px;left:10px;color:#fff;font-family:monospace;font-size:14px;z-index:1000"></div></body></html>',
  );

  // Initialize Filament after window is ready
  mainWindow.webContents.on("did-finish-load", () => {
    initFilament();
    startRenderLoop();
  });

  mainWindow.on("closed", () => {
    stopRenderLoop();
    cleanupFilament();
    mainWindow = null;
  });

  // Update viewport on resize
  mainWindow.on("resize", () => {
    if (view && camera) {
      const { width, height } = mainWindow.getBounds();
      view.setViewport(0, 0, width, height);
      camera.setProjection(45, width / height, 0.1, 100);
    }
  });
}

function initFilament() {
  try {
    console.log("Initializing Filament...");

    // Create engine
    engine = filament.createEngine({
      backend: "opengl",
      featureLevel: 1,
    });
    console.log("✓ Engine created");

    // Create renderer
    renderer = engine.createRenderer();
    console.log("✓ Renderer created");

    // Create scene
    scene = engine.createScene();
    console.log("✓ Scene created");

    // Create view
    view = engine.createView();
    console.log("✓ View created");

    // Create camera
    camera = engine.createCamera();
    console.log("✓ Camera created");

    // Create swap chain
    swapChain = engine.createSwapChain(mainWindow);
    console.log("✓ Swap chain created");

    // Configure view
    const { width, height } = mainWindow.getBounds();
    view.setScene(scene);
    view.setCamera(camera);
    view.setViewport(0, 0, width, height);
    view.setPostProcessingEnabled(false);
    console.log("✓ View configured");

    // Configure camera
    camera.setProjection(45, width / height, 0.1, 100);
    camera.lookAt(
      [0, 2, 5], // eye position
      [0, 0, 0], // look at target
      [0, 1, 0], // up vector
    );
    camera.setExposure(16.0, 1 / 125, 100);
    console.log("✓ Camera configured");

    // Create cube geometry
    console.log("Creating cube geometry...");
    const cube = createCube(1.0);
    console.log(
      `✓ Cube created: ${cube.vertexCount} vertices, ${cube.indexCount} indices`,
    );

    // TODO: Create vertex and index buffers
    // TODO: Create material
    // TODO: Create renderable entity
    // For now, we'll just render the empty scene

    console.log("Filament initialization complete!");
    console.log(
      "Note: Geometry created but not yet uploaded (requires material compilation)",
    );
  } catch (error) {
    console.error("Failed to initialize Filament:", error);
    app.quit();
  }
}

let renderLoopId = null;

function startRenderLoop() {
  console.log("Starting render loop...");

  function render() {
    try {
      const now = Date.now();
      const deltaTime = (now - lastTime) / 1000; // Convert to seconds
      lastTime = now;

      // Update FPS counter
      fpsCounter.update(deltaTime);

      // Update rotation
      rotation += deltaTime * 45; // 45 degrees per second
      if (rotation >= 360) rotation -= 360;

      // TODO: Update entity transform with rotation
      // This would require transform components which we'll add later

      // Render frame
      if (renderer && swapChain && view && !engine.isDestroyed) {
        if (renderer.beginFrame(swapChain)) {
          renderer.render(view);
          renderer.endFrame();
        }
      }

      // Update FPS display every 10 frames
      if (
        Math.floor(now / 100) !== Math.floor((now - deltaTime * 1000) / 100)
      ) {
        updateFPSDisplay();
      }
    } catch (error) {
      console.error("Render error:", error);
    }

    // Continue loop
    if (mainWindow && !mainWindow.isDestroyed()) {
      renderLoopId = setTimeout(render, 16); // ~60 FPS
    }
  }

  render();
}

function updateFPSDisplay() {
  if (!mainWindow || mainWindow.isDestroyed()) return;

  const fps = Math.round(fpsCounter.getFPS());
  const frameTime = fpsCounter.getFrameTime().toFixed(2);

  mainWindow.webContents
    .executeJavaScript(
      `(function() {
    const info = document.getElementById('info');
    if (info) {
      info.innerHTML = \`
        <div style="background:rgba(0,0,0,0.7);padding:10px;border-radius:5px;">
          <div>FPS: ${fps}</div>
          <div>Frame Time: ${frameTime}ms</div>
          <div>Rotation: ${Math.round(rotation)}°</div>
          <div style="margin-top:10px;font-size:12px;color:#888;">
            Rotating Cube Demo<br/>
            (Geometry created, rendering empty scene)
          </div>
        </div>
      \`;
    }
  })()`,
    )
    .catch(() => {});
}

function stopRenderLoop() {
  if (renderLoopId) {
    clearTimeout(renderLoopId);
    renderLoopId = null;
  }
}

function cleanupFilament() {
  console.log("Cleaning up Filament...");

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
  stopRenderLoop();
  cleanupFilament();
});

console.log("Rotating Cube Sample");
console.log("====================");
console.log("This sample demonstrates:");
console.log("- Geometry creation with createCube()");
console.log("- FPS counter and performance monitoring");
console.log("- Animation loop with rotation");
console.log("- Window resize handling");
console.log("");
console.log("Note: Full rendering requires material compilation");
console.log("      which will be added in the next phase.");
console.log("");
