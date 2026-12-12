#!/usr/bin/env node
/**
 * Multiple Objects - Filament + Electron Example
 *
 * Demonstrates rendering multiple objects with different:
 * - Geometries (cube, sphere, plane)
 * - Materials (colors, properties)
 * - Transforms (position, rotation, scale)
 * - Animations (different speeds and axes)
 */

const { app, BrowserWindow, filament } = require('electron');
const { createCube, createSphere } = require('electron/lib/browser/api/filament-geometry');
const { Materials } = require('electron/lib/browser/api/filament-material-builder');
const { EntityManager } = require('electron/lib/browser/api/filament-entity');
const { FPSCounter } = require('electron/lib/browser/api/filament-utils');

let mainWindow = null;
let engine = null;
let renderer = null;
let scene = null;
let view = null;
let camera = null;
let swapChain = null;

const entityManager = new EntityManager();
const entities = {
  cube1: null,
  cube2: null,
  sphere1: null,
  sphere2: null,
  plane: null
};

const fpsCounter = new FPSCounter();
let lastTime = Date.now();
let totalTime = 0;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    title: 'Multiple Objects - Filament',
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
            background: linear-gradient(135deg, #0f0c29, #302b63, #24243e);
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
            min-width: 300px;
          }
          h3 {
            margin: 0 0 12px 0;
            color: #00d4ff;
            border-bottom: 2px solid #00d4ff;
            padding-bottom: 8px;
          }
          .object {
            margin: 10px 0;
            padding: 10px;
            background: rgba(0, 212, 255, 0.1);
            border-left: 3px solid #00d4ff;
            border-radius: 4px;
          }
          .object-name {
            font-weight: bold;
            color: #00d4ff;
          }
          .object-info {
            font-size: 11px;
            color: #888;
            margin-top: 5px;
          }
        </style>
      </head>
      <body>
        <div id="info">
          <h3>🎲 Multiple Objects</h3>
          <div style="margin-bottom: 15px;">
            <div style="color: #888; font-size: 11px;">FPS</div>
            <div style="color: #00d4ff; font-weight: bold; font-size: 20px;" id="fps">0</div>
          </div>

          <div class="object">
            <div class="object-name">Red Cube</div>
            <div class="object-info">Rotating on Y axis</div>
          </div>

          <div class="object">
            <div class="object-name">Green Cube</div>
            <div class="object-info">Rotating on X axis</div>
          </div>

          <div class="object">
            <div class="object-name">Blue Sphere</div>
            <div class="object-info">Bobbing up and down</div>
          </div>

          <div class="object">
            <div class="object-name">Yellow Sphere</div>
            <div class="object-info">Orbiting around center</div>
          </div>

          <div class="object">
            <div class="object-name">Gray Plane</div>
            <div class="object-info">Ground (static)</div>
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
}

function initFilament() {
  try {
    console.log('Initializing Filament...');

    engine = filament.createEngine({ backend: 'opengl' });
    renderer = engine.createRenderer();
    scene = engine.createScene();
    view = engine.createView();
    camera = engine.createCamera();
    swapChain = engine.createSwapChain(mainWindow);

    const { width, height } = mainWindow.getBounds();
    view.setScene(scene);
    view.setCamera(camera);
    view.setViewport(0, 0, width, height);
    view.setPostProcessingEnabled(false);

    camera.setProjection(45, width / height, 0.1, 100);
    camera.lookAt([0, 5, 12], [0, 0, 0], [0, 1, 0]);
    camera.setExposure(16.0, 1/125, 100);

    console.log('✓ Filament initialized');
  } catch (error) {
    console.error('Failed to initialize Filament:', error);
    app.quit();
  }
}

function createScene() {
  console.log('Creating multiple objects...');

  // Red cube (left)
  entities.cube1 = entityManager.createEntity('red-cube');
  entityManager.addTransform(entities.cube1, [-3, 0, 0], [0, 0, 0], [1, 1, 1]);
  entityManager.addTag(entities.cube1, 'animated');
  scene.addEntity(entities.cube1);
  console.log('✓ Red cube created');

  // Green cube (right)
  entities.cube2 = entityManager.createEntity('green-cube');
  entityManager.addTransform(entities.cube2, [3, 0, 0], [0, 0, 0], [1, 1, 1]);
  entityManager.addTag(entities.cube2, 'animated');
  scene.addEntity(entities.cube2);
  console.log('✓ Green cube created');

  // Blue sphere (center-left)
  entities.sphere1 = entityManager.createEntity('blue-sphere');
  entityManager.addTransform(entities.sphere1, [-1.5, 2, 0], [0, 0, 0], [0.8, 0.8, 0.8]);
  entityManager.addTag(entities.sphere1, 'animated');
  scene.addEntity(entities.sphere1);
  console.log('✓ Blue sphere created');

  // Yellow sphere (center-right)
  entities.sphere2 = entityManager.createEntity('yellow-sphere');
  entityManager.addTransform(entities.sphere2, [1.5, 2, 0], [0, 0, 0], [0.8, 0.8, 0.8]);
  entityManager.addTag(entities.sphere2, 'animated');
  scene.addEntity(entities.sphere2);
  console.log('✓ Yellow sphere created');

  // Ground plane
  entities.plane = entityManager.createEntity('ground-plane');
  entityManager.addTransform(entities.plane, [0, -2, 0], [0, 0, 0], [10, 1, 10]);
  scene.addEntity(entities.plane);
  console.log('✓ Ground plane created');

  // Create geometries
  const cubeGeometry = createCube(1.0);
  const sphereGeometry = createSphere(0.8, 32, 16);
  const planeGeometry = createPlane(10, 10, 1, 1);

  console.log('✓ All objects created');
  console.log(`  Total entities: ${entityManager.getStats().entityCount}`);
}

let renderLoopId = null;

function startRenderLoop() {
  function render() {
    try {
      const now = Date.now();
      const deltaTime = (now - lastTime) / 1000;
      lastTime = now;
      totalTime += deltaTime;

      fpsCounter.update(deltaTime);

      // Animate red cube (rotate Y)
      if (entities.cube1) {
        entityManager.rotate(entities.cube1, [0, deltaTime * 1.0, 0]);
      }

      // Animate green cube (rotate X)
      if (entities.cube2) {
        entityManager.rotate(entities.cube2, [deltaTime * 1.5, 0, 0]);
      }

      // Animate blue sphere (bob up and down)
      if (entities.sphere1) {
        const transform = entityManager.getTransform(entities.sphere1);
        if (transform) {
          transform.position[1] = 2 + Math.sin(totalTime * 2) * 0.5;
          transform.dirty = true;
        }
      }

      // Animate yellow sphere (orbit)
      if (entities.sphere2) {
        const transform = entityManager.getTransform(entities.sphere2);
        if (transform) {
          const radius = 3;
          transform.position[0] = Math.cos(totalTime) * radius;
          transform.position[2] = Math.sin(totalTime) * radius;
          transform.dirty = true;
        }
      }

      // Update matrices
      Object.values(entities).forEach(entity => {
        if (entity) entityManager.getMatrix(entity);
      });

      // Render
      if (renderer && swapChain && view && !engine.isDestroyed) {
        if (renderer.beginFrame(swapChain)) {
          renderer.render(view);
          renderer.endFrame();
        }
      }

      // Update UI
      if (mainWindow && !mainWindow.isDestroyed()) {
        const fps = Math.round(fpsCounter.getFPS());
        mainWindow.webContents.executeJavaScript(`
          document.getElementById('fps').textContent = '${fps}';
        `).catch(() => {});
      }
    } catch (error) {
      console.error('Render error:', error);
    }

    if (mainWindow && !mainWindow.isDestroyed()) {
      renderLoopId = setTimeout(render, 16);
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
  console.log('Cleaning up...');
  entityManager.clear();
  if (engine && !engine.isDestroyed) {
    engine.destroy();
  }
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
app.on('before-quit', () => {
  stopRenderLoop();
  cleanupFilament();
});

console.log('Multiple Objects Example');
console.log('=======================');
console.log('Demonstrates multiple objects with different animations');
