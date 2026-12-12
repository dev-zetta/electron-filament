#!/usr/bin/env node
/**
 * Camera Controls - Filament + Electron Example
 *
 * Demonstrates different camera modes and controls:
 * - Perspective vs Orthographic projection
 * - Camera movement (orbit, pan, zoom)
 * - LookAt positioning
 * - Exposure settings
 * - Keyboard controls
 */

const { app, BrowserWindow, filament } = require('electron');
const { createSphere } = require('electron/lib/browser/api/filament-geometry');
const { Materials } = require('electron/lib/browser/api/filament-material-builder');
const { EntityManager } = require('electron/lib/browser/api/filament-entity');
const { FPSCounter, degToRad } = require('electron/lib/browser/api/filament-utils');

let mainWindow = null;
let engine = null;
let renderer = null;
let scene = null;
let view = null;
let camera = null;
let swapChain = null;

const entityManager = new EntityManager();
const entities = [];

const fpsCounter = new FPSCounter();
let lastTime = Date.now();

// Camera state
let cameraDistance = 10;
let cameraAngle = 0;
let cameraHeight = 5;
let isPerspective = true;
let exposure = { aperture: 16.0, shutterSpeed: 1/125, sensitivity: 100 };

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    title: 'Camera Controls - Filament',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });

  mainWindow.loadURL(`data:text/html,
    <html>
      <head>
        <style>
          body {
            margin: 0;
            background: #1a1a2e;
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
          }
          .control {
            margin: 8px 0;
            padding: 8px;
            background: rgba(0, 212, 255, 0.1);
            border-radius: 4px;
          }
          .key {
            display: inline-block;
            padding: 2px 8px;
            background: #00d4ff;
            color: #000;
            border-radius: 3px;
            font-weight: bold;
            font-size: 11px;
          }
        </style>
      </head>
      <body>
        <div id="info">
          <h3>📷 Camera Controls</h3>
          <div style="margin-bottom: 15px;">
            <div style="color: #888; font-size: 11px;">FPS</div>
            <div style="color: #00d4ff; font-weight: bold;" id="fps">0</div>
          </div>

          <div style="margin-bottom: 15px;">
            <div style="color: #888; font-size: 11px;">Mode</div>
            <div style="color: #00d4ff; font-weight: bold;" id="mode">Perspective</div>
          </div>

          <div style="margin-bottom: 15px; padding-bottom: 15px; border-bottom: 1px solid #333;">
            <div style="color: #888; font-size: 11px;">Controls:</div>
            <div class="control">
              <span class="key">P</span> Toggle Projection
            </div>
            <div class="control">
              <span class="key">←</span> <span class="key">→</span> Orbit
            </div>
            <div class="control">
              <span class="key">↑</span> <span class="key">↓</span> Height
            </div>
            <div class="control">
              <span class="key">+</span> <span class="key">-</span> Zoom
            </div>
            <div class="control">
              <span class="key">R</span> Reset Camera
            </div>
          </div>

          <div style="color: #888; font-size: 11px;">
            Distance: <span id="distance" style="color: #00d4ff;">10</span><br/>
            Angle: <span id="angle" style="color: #00d4ff;">0</span>°<br/>
            Height: <span id="height" style="color: #00d4ff;">5</span>
          </div>
        </div>

        <script>
          document.addEventListener('keydown', (e) => {
            require('electron').ipcRenderer.send('key-press', e.key);
          });
        </script>
      </body>
    </html>
  `);

  mainWindow.webContents.on('did-finish-load', () => {
    initFilament();
    createScene();
    setupKeyboardControls();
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

    updateCamera();
    console.log('✓ Filament initialized');
  } catch (error) {
    console.error('Failed to initialize Filament:', error);
    app.quit();
  }
}

function createScene() {
  console.log('Creating scene...');

  // Create a grid of objects
  for (let x = -2; x <= 2; x++) {
    for (let z = -2; z <= 2; z++) {
      const entity = entityManager.createEntity(`object-${x}-${z}`);
      entityManager.addTransform(entity, [x * 2, 0, z * 2], [0, 0, 0], [0.5, 0.5, 0.5]);
      scene.addEntity(entity);
      entities.push(entity);
    }
  }

  // Ground plane
  const plane = entityManager.createEntity('ground');
  entityManager.addTransform(plane, [0, -1, 0], [0, 0, 0], [20, 1, 20]);
  scene.addEntity(plane);

  console.log(`✓ Created ${entities.length + 1} objects`);
}

function setupKeyboardControls() {
  const { ipcMain } = require('electron');

  ipcMain.on('key-press', (event, key) => {
    switch(key.toLowerCase()) {
      case 'p':
        isPerspective = !isPerspective;
        updateCamera();
        break;
      case 'arrowleft':
        cameraAngle -= 15;
        updateCamera();
        break;
      case 'arrowright':
        cameraAngle += 15;
        updateCamera();
        break;
      case 'arrowup':
        cameraHeight += 1;
        updateCamera();
        break;
      case 'arrowdown':
        cameraHeight -= 1;
        updateCamera();
        break;
      case '+':
      case '=':
        cameraDistance = Math.max(3, cameraDistance - 1);
        updateCamera();
        break;
      case '-':
      case '_':
        cameraDistance = Math.min(30, cameraDistance + 1);
        updateCamera();
        break;
      case 'r':
        cameraDistance = 10;
        cameraAngle = 0;
        cameraHeight = 5;
        isPerspective = true;
        updateCamera();
        break;
    }
  });
}

function updateCamera() {
  if (!camera) return;

  const { width, height } = mainWindow.getBounds();
  const aspect = width / height;

  // Calculate camera position
  const angleRad = degToRad(cameraAngle);
  const eyeX = Math.sin(angleRad) * cameraDistance;
  const eyeZ = Math.cos(angleRad) * cameraDistance;
  const eyeY = cameraHeight;

  // Set projection
  if (isPerspective) {
    camera.setProjection(45, aspect, 0.1, 100);
  } else {
    const zoom = cameraDistance / 10;
    camera.setProjectionOrtho(
      -aspect * zoom * 5,
      aspect * zoom * 5,
      -zoom * 5,
      zoom * 5,
      0.1,
      100
    );
  }

  // Set camera position
  camera.lookAt(
    [eyeX, eyeY, eyeZ],
    [0, 0, 0],
    [0, 1, 0]
  );

  camera.setExposure(exposure.aperture, exposure.shutterSpeed, exposure.sensitivity);
}

let renderLoopId = null;

function startRenderLoop() {
  function render() {
    try {
      const now = Date.now();
      const deltaTime = (now - lastTime) / 1000;
      lastTime = now;

      fpsCounter.update(deltaTime);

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
          document.getElementById('mode').textContent = '${isPerspective ? 'Perspective' : 'Orthographic'}';
          document.getElementById('distance').textContent = '${cameraDistance.toFixed(1)}';
          document.getElementById('angle').textContent = '${cameraAngle}';
          document.getElementById('height').textContent = '${cameraHeight.toFixed(1)}';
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

console.log('Camera Controls Example');
console.log('======================');
console.log('Use keyboard to control camera');
