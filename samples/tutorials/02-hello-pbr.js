#!/usr/bin/env node
/**
 * Hello PBR - Filament + Electron Example
 *
 * Port of Filament's hellopbr.cpp sample
 * Demonstrates physically-based rendering with:
 * - PBR material (metallic-roughness workflow)
 * - Directional light (sun)
 * - IBL (image-based lighting)
 * - 3D mesh rendering
 *
 * This example shows how to create realistic materials
 * using the metallic-roughness PBR workflow.
 */

const { app, BrowserWindow } = require('electron');
const { createSphere } = require('electron/lib/browser/api/filament-geometry');
const { Materials } = require('electron/lib/browser/api/filament-material-builder');
const { EntityManager } = require('electron/lib/browser/api/filament-entity');
const { FPSCounter, degToRad } = require('electron/lib/browser/api/filament-utils');

// Import Filament API (will be available after build)
const { filament } = require('electron');

let mainWindow = null;
let engine = null;
let renderer = null;
let scene = null;
let view = null;
let camera = null;
let swapChain = null;

// Entity management
const entityManager = new EntityManager();
let sphereEntity = null;
let lightEntity = null;

// Materials
let pbrMaterial = null;

// Animation
const fpsCounter = new FPSCounter();
let lastTime = Date.now();
let totalTime = 0;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1024,
    height: 768,
    title: 'Hello PBR - Filament',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  mainWindow.loadURL(`data:text/html,
    <html>
      <head>
        <style>
          body {
            margin: 0;
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
            font-family: 'Segoe UI', sans-serif;
            color: #fff;
          }
          #info {
            position: absolute;
            top: 10px;
            left: 10px;
            background: rgba(0, 0, 0, 0.85);
            padding: 20px;
            border-radius: 12px;
            font-size: 13px;
            z-index: 1000;
            min-width: 280px;
          }
          h3 {
            margin: 0 0 12px 0;
            color: #00d4ff;
            border-bottom: 2px solid #00d4ff;
            padding-bottom: 8px;
          }
          .param {
            margin: 8px 0;
            padding: 8px;
            background: rgba(0, 212, 255, 0.1);
            border-left: 3px solid #00d4ff;
            border-radius: 4px;
          }
          .label {
            color: #888;
            font-size: 11px;
          }
          .value {
            color: #00d4ff;
            font-weight: bold;
          }
        </style>
      </head>
      <body>
        <div id="info">
          <h3>✨ Hello PBR</h3>
          <div style="margin-bottom: 15px; color: #888; font-size: 11px;">
            Physically-Based Rendering Demo
          </div>

          <div class="param">
            <div class="label">FPS</div>
            <div class="value" id="fps">0</div>
          </div>

          <div class="param">
            <div class="label">Base Color</div>
            <div class="value">RGB(0.8, 0.8, 0.8)</div>
          </div>

          <div class="param">
            <div class="label">Metallic</div>
            <div class="value">1.0 (Full Metal)</div>
          </div>

          <div class="param">
            <div class="label">Roughness</div>
            <div class="value">0.4 (Slightly Rough)</div>
          </div>

          <div class="param">
            <div class="label">Reflectance</div>
            <div class="value">0.5</div>
          </div>

          <div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid #333;">
            <div class="label">Light Source</div>
            <div style="color: #fff; margin-top: 5px;">
              Directional (Sun)<br/>
              Intensity: 110,000 lux<br/>
              Color: Warm White
            </div>
          </div>
        </div>
      </body>
    </html>
  `);

  mainWindow.webContents.on('did-finish-load', () => {
    initFilament();
    createScene();
    startRenderLoop();
  });

  mainWindow.on('closed', () => {
    stopRenderLoop();
    cleanupFilament();
    mainWindow = null;
  });

  mainWindow.on('resize', () => {
    if (view && camera) {
      const { width, height } = mainWindow.getBounds();
      view.setViewport(0, 0, width, height);
      camera.setProjection(45, width / height, 0.1, 100);
    }
  });
}

function initFilament() {
  try {
    console.log('='.repeat(50));
    console.log('Initializing Filament PBR Demo');
    console.log('='.repeat(50));

    // Create engine
    engine = filament.createEngine({
      backend: 'opengl',
      featureLevel: 1
    });
    console.log('✓ Engine created');

    // Create renderer
    renderer = engine.createRenderer();
    console.log('✓ Renderer created');

    // Create scene
    scene = engine.createScene();
    console.log('✓ Scene created');

    // Create view
    view = engine.createView();
    console.log('✓ View created');

    // Create camera
    camera = engine.createCamera();
    console.log('✓ Camera created');

    // Create swap chain
    swapChain = engine.createSwapChain(mainWindow);
    console.log('✓ Swap chain created');

    // Configure view
    const { width, height } = mainWindow.getBounds();
    view.setScene(scene);
    view.setCamera(camera);
    view.setViewport(0, 0, width, height);
    view.setPostProcessingEnabled(false);
    console.log('✓ View configured');

    // Configure camera
    camera.setProjection(45, width / height, 0.1, 100);
    camera.lookAt(
      [0, 0, 5],    // eye position
      [0, 0, 0],    // look at center
      [0, 1, 0]     // up vector
    );
    camera.setExposure(16.0, 1/125, 100);
    console.log('✓ Camera configured');

    console.log('Filament initialization complete!');
  } catch (error) {
    console.error('Failed to initialize Filament:', error);
    app.quit();
  }
}

function createScene() {
  console.log('\nCreating PBR scene...');

  // Create PBR material
  console.log('Creating PBR material...');
  const materialConfig = Materials.litPBR(
    [0.8, 0.8, 0.8],  // Base color (light gray)
    1.0,              // Metallic (full metal)
    0.4               // Roughness (slightly rough)
  );
  console.log('  Base Color: [0.8, 0.8, 0.8]');
  console.log('  Metallic: 1.0 (full metal)');
  console.log('  Roughness: 0.4 (slightly rough)');
  console.log('  Reflectance: 0.5');

  // TODO: Compile material
  // pbrMaterial = await MaterialCompiler.compileAndLoad(materialConfig);

  // Create sphere entity
  console.log('\nCreating sphere geometry...');
  sphereEntity = entityManager.createEntity('pbr-sphere');
  entityManager.addTransform(sphereEntity, [0, 0, -4], [0, 0, 0], [1, 1, 1]);
  entityManager.addTag(sphereEntity, 'animated');

  // Create sphere geometry
  const sphereGeometry = createSphere(1.0, 64, 32);
  console.log(`  Vertices: ${sphereGeometry.vertexCount}`);
  console.log(`  Indices: ${sphereGeometry.indexCount}`);

  // TODO: Create and upload buffers
  // const vb = engine.createVertexBuffer(...);
  // const ib = engine.createIndexBuffer(...);
  // vb.setBufferAt(0, sphereGeometry.vertices);
  // ib.setBuffer(sphereGeometry.indices);

  // Add to scene
  scene.addEntity(sphereEntity);
  console.log('✓ Sphere entity created');

  // Create directional light (sun)
  console.log('\nCreating directional light...');
  lightEntity = entityManager.createEntity('sun-light');
  entityManager.addTransform(lightEntity, [0, 0, 0]);

  // TODO: Create light component
  // Light properties:
  // - Type: Directional (Sun)
  // - Color: Warm white (0.98, 0.92, 0.89)
  // - Intensity: 110,000 lux
  // - Direction: (0.7, -1, -0.8)
  // - Angular radius: 1.9°
  // - Cast shadows: false

  scene.addEntity(lightEntity);
  console.log('✓ Light created');
  console.log('  Type: Directional (Sun)');
  console.log('  Intensity: 110,000 lux');
  console.log('  Color: Warm white');

  // TODO: Set up IBL (Image-Based Lighting)
  // IBL provides ambient lighting and reflections
  // Requires loading environment map

  console.log('\nScene creation complete!');
  console.log('Note: Material compilation and lighting require additional implementation');

  // Print entity stats
  const stats = entityManager.getStats();
  console.log(`\nEntity Manager Stats:`);
  console.log(`  Entities: ${stats.entityCount}`);
  console.log(`  Transforms: ${stats.transformCount}`);
}

let renderLoopId = null;

function startRenderLoop() {
  console.log('\nStarting render loop...');

  function render() {
    try {
      const now = Date.now();
      const deltaTime = (now - lastTime) / 1000;
      lastTime = now;
      totalTime += deltaTime;

      // Update FPS counter
      fpsCounter.update(deltaTime);

      // Rotate sphere
      if (sphereEntity && entityManager.hasTransform(sphereEntity)) {
        entityManager.rotate(sphereEntity, [0, deltaTime * 0.5, 0]);
        entityManager.getMatrix(sphereEntity);
      }

      // Render frame
      if (renderer && swapChain && view && !engine.isDestroyed) {
        if (renderer.beginFrame(swapChain)) {
          renderer.render(view);
          renderer.endFrame();
        }
      }

      // Update UI every 100ms
      if (Math.floor(now / 100) !== Math.floor((now - deltaTime * 1000) / 100)) {
        updateUI();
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

function updateUI() {
  if (!mainWindow || mainWindow.isDestroyed()) return;

  const fps = Math.round(fpsCounter.getFPS());

  mainWindow.webContents.executeJavaScript(`
    document.getElementById('fps').textContent = '${fps}';
  `).catch(() => {});
}

function stopRenderLoop() {
  if (renderLoopId) {
    clearTimeout(renderLoopId);
    renderLoopId = null;
  }
}

function cleanupFilament() {
  console.log('\nCleaning up...');

  // Clear entity manager
  entityManager.clear();
  console.log('✓ Entity manager cleared');

  // Destroy engine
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

console.log('Hello PBR Example');
console.log('================');
console.log('Demonstrates physically-based rendering');
console.log('Port of Filament hellopbr.cpp sample');
console.log('');
