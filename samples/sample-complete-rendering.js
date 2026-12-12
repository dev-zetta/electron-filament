#!/usr/bin/env node
/**
 * Complete Rendering Example
 *
 * Demonstrates a complete rendering pipeline with:
 * - Entity management
 * - Transform system
 * - Multiple objects
 * - Animation
 * - Camera controls
 */

const { app, BrowserWindow, filament } = require('electron');
const { createCube, createSphere, createPlane } = require('electron/lib/browser/api/filament-geometry');
const { FPSCounter, degToRad, mat4RotationY } = require('electron/lib/browser/api/filament-utils');
const { EntityManager } = require('electron/lib/browser/api/filament-entity');

let mainWindow = null;
let engine = null;
let renderer = null;
let scene = null;
let view = null;
let camera = null;
let swapChain = null;

// Entity management
const entityManager = new EntityManager();
let cubeEntity = null;
let sphereEntity = null;
let planeEntity = null;

// Animation state
const fpsCounter = new FPSCounter();
let lastTime = Date.now();
let totalTime = 0;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1024,
    height: 768,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  // Load HTML with UI
  mainWindow.loadURL(`data:text/html,
    <html>
      <head>
        <style>
          body {
            margin: 0;
            background: #1a1a1a;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            color: #fff;
          }
          #info {
            position: absolute;
            top: 10px;
            left: 10px;
            background: rgba(0, 0, 0, 0.8);
            padding: 15px;
            border-radius: 8px;
            font-size: 13px;
            line-height: 1.6;
            z-index: 1000;
            min-width: 250px;
          }
          .stat-label {
            color: #888;
            display: inline-block;
            width: 120px;
          }
          .stat-value {
            color: #4CAF50;
            font-weight: bold;
          }
          h3 {
            margin: 0 0 10px 0;
            color: #4CAF50;
            font-size: 16px;
          }
          .section {
            margin-top: 15px;
            padding-top: 15px;
            border-top: 1px solid #333;
          }
        </style>
      </head>
      <body>
        <div id="info">
          <h3>🎮 Complete Rendering Demo</h3>
          <div>
            <span class="stat-label">FPS:</span>
            <span class="stat-value" id="fps">0</span>
          </div>
          <div>
            <span class="stat-label">Frame Time:</span>
            <span class="stat-value" id="frametime">0</span> ms
          </div>
          <div class="section">
            <h3>📦 Scene Objects</h3>
            <div id="objects"></div>
          </div>
          <div class="section">
            <h3>ℹ️ Status</h3>
            <div id="status" style="color: #888; font-size: 11px;"></div>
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
    console.log('Initializing Filament Complete Rendering Demo');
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
      [0, 3, 8],    // eye position (higher and further back)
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
  console.log('\nCreating scene objects...');

  // Create cube entity
  cubeEntity = entityManager.createEntity('rotating-cube');
  entityManager.addTransform(cubeEntity, [-2, 0, 0], [0, 0, 0], [1, 1, 1]);
  entityManager.addTag(cubeEntity, 'animated');
  console.log('✓ Cube entity created');

  // Create sphere entity
  sphereEntity = entityManager.createEntity('sphere');
  entityManager.addTransform(sphereEntity, [2, 0, 0], [0, 0, 0], [1, 1, 1]);
  entityManager.addTag(sphereEntity, 'animated');
  console.log('✓ Sphere entity created');

  // Create plane entity (ground)
  planeEntity = entityManager.createEntity('ground-plane');
  entityManager.addTransform(planeEntity, [0, -1.5, 0], [0, 0, 0], [5, 1, 5]);
  console.log('✓ Plane entity created');

  // Create geometry
  const cubeGeometry = createCube(1.0);
  console.log(`  Cube: ${cubeGeometry.vertexCount} vertices, ${cubeGeometry.indexCount} indices`);

  const sphereGeometry = createSphere(1.0, 32, 16);
  console.log(`  Sphere: ${sphereGeometry.vertexCount} vertices, ${sphereGeometry.indexCount} indices`);

  const planeGeometry = createPlane(10, 10, 1, 1);
  console.log(`  Plane: ${planeGeometry.vertexCount} vertices, ${planeGeometry.indexCount} indices`);

  // Add entities to scene
  scene.addEntity(cubeEntity);
  scene.addEntity(sphereEntity);
  scene.addEntity(planeEntity);
  console.log('✓ Entities added to scene');

  // TODO: Create and upload buffers (requires buffer creation API)
  // TODO: Create materials (requires material compilation)
  // TODO: Create renderables (requires renderable builder)

  console.log('\nScene creation complete!');
  console.log('Note: Geometry created but not yet uploaded (requires material compilation)');

  // Print entity manager stats
  const stats = entityManager.getStats();
  console.log(`\nEntity Manager Stats:`);
  console.log(`  Entities: ${stats.entityCount}`);
  console.log(`  Transforms: ${stats.transformCount}`);
  console.log(`  Renderables: ${stats.renderableCount}`);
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

      // Update animations
      updateAnimations(deltaTime);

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

function updateAnimations(deltaTime) {
  // Rotate cube
  if (cubeEntity && entityManager.hasTransform(cubeEntity)) {
    const transform = entityManager.getTransform(cubeEntity);
    if (transform) {
      // Rotate around Y axis
      transform.rotation[1] += deltaTime * 1.0; // 1 radian per second
      // Bob up and down
      transform.position[1] = Math.sin(totalTime * 2) * 0.5;
      transform.dirty = true;
    }
  }

  // Rotate sphere (opposite direction)
  if (sphereEntity && entityManager.hasTransform(sphereEntity)) {
    const transform = entityManager.getTransform(sphereEntity);
    if (transform) {
      // Rotate around Y axis (opposite)
      transform.rotation[1] -= deltaTime * 1.5;
      // Bob up and down (offset phase)
      transform.position[1] = Math.sin(totalTime * 2 + Math.PI) * 0.5;
      transform.dirty = true;
    }
  }

  // Update transformation matrices
  entityManager.getMatrix(cubeEntity);
  entityManager.getMatrix(sphereEntity);
}

function updateUI() {
  if (!mainWindow || mainWindow.isDestroyed()) return;

  const fps = Math.round(fpsCounter.getFPS());
  const frameTime = fpsCounter.getFrameTime().toFixed(2);

  // Get entity info
  const cubeTransform = entityManager.getTransform(cubeEntity);
  const sphereTransform = entityManager.getTransform(sphereEntity);

  const cubeRotation = cubeTransform ? (cubeTransform.rotation[1] * 180 / Math.PI) % 360 : 0;
  const sphereRotation = sphereTransform ? (sphereTransform.rotation[1] * 180 / Math.PI) % 360 : 0;

  mainWindow.webContents.executeJavaScript(`
    document.getElementById('fps').textContent = '${fps}';
    document.getElementById('frametime').textContent = '${frameTime}';

    document.getElementById('objects').innerHTML = \`
      <div style="margin: 5px 0;">
        <strong>Cube:</strong> Rotation ${Math.round(cubeRotation)}°
      </div>
      <div style="margin: 5px 0;">
        <strong>Sphere:</strong> Rotation ${Math.round(sphereRotation)}°
      </div>
      <div style="margin: 5px 0;">
        <strong>Plane:</strong> Ground
      </div>
    \`;

    document.getElementById('status').innerHTML = \`
      Engine: Active<br/>
      Entities: ${entityManager.getStats().entityCount}<br/>
      Transforms: ${entityManager.getStats().transformCount}<br/>
      Time: ${totalTime.toFixed(1)}s
    \`;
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

console.log('Complete Rendering Example');
console.log('=========================');
console.log('This example demonstrates:');
console.log('- Entity management system');
console.log('- Transform components');
console.log('- Multiple animated objects');
console.log('- Scene graph');
console.log('- Performance monitoring');
console.log('');
