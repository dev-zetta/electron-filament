#!/usr/bin/env node
/**
 * Textured Quad - Filament + Electron Example
 *
 * Port of Filament's texturedquad.cpp sample
 * Demonstrates:
 * - Texture loading
 * - UV mapping
 * - Textured materials
 * - Quad rendering
 *
 * This example shows how to apply textures to geometry.
 */

const { app, BrowserWindow } = require('electron');
const { filament } = require('electron');
const { createPlane } = require('electron/lib/browser/api/filament-geometry');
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
let quadEntity = null;
let texture = null;
let material = null;

const fpsCounter = new FPSCounter();
let lastTime = Date.now();

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    title: 'Textured Quad - Filament',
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
          }
          h3 {
            margin: 0 0 12px 0;
            color: #00d4ff;
          }
        </style>
      </head>
      <body>
        <div id="info">
          <h3>🖼️ Textured Quad</h3>
          <div>Texture mapping demonstration</div>
          <div style="margin-top: 10px;">
            <div style="color: #888; font-size: 11px;">FPS:</div>
            <div style="color: #00d4ff; font-weight: bold;" id="fps">0</div>
          </div>
          <div style="margin-top: 15px; color: #888; font-size: 11px;">
            Port of Filament's texturedquad.cpp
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
    camera.lookAt([0, 0, 3], [0, 0, 0], [0, 1, 0]);
    camera.setExposure(16.0, 1/125, 100);

    console.log('✓ Filament initialized');
  } catch (error) {
    console.error('Failed to initialize Filament:', error);
    app.quit();
  }
}

function createScene() {
  console.log('Creating textured quad...');

  // Create textured material
  const materialConfig = Materials.textured(false); // No normal map

  // TODO: Compile material and load texture
  // material = await MaterialCompiler.compileAndLoad(materialConfig);
  // texture = await TextureLoader.load('path/to/texture.png');

  // Create quad entity
  quadEntity = entityManager.createEntity('textured-quad');
  entityManager.addTransform(quadEntity, [0, 0, 0], [0, 0, 0], [2, 2, 1]);

  // Create quad geometry with UVs
  const quadGeometry = createPlane(2, 2, 1, 1);
  console.log(`  Vertices: ${quadGeometry.vertexCount}`);
  console.log(`  Indices: ${quadGeometry.indexCount}`);

  // TODO: Create and upload buffers with UV coordinates
  // const vb = engine.createVertexBuffer(...);
  // const ib = engine.createIndexBuffer(...);

  scene.addEntity(quadEntity);
  console.log('✓ Quad created');

  console.log('\nNote: Texture loading requires additional implementation');
}

let renderLoopId = null;

function startRenderLoop() {
  function render() {
    try {
      const now = Date.now();
      const deltaTime = (now - lastTime) / 1000;
      lastTime = now;

      fpsCounter.update(deltaTime);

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
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  stopRenderLoop();
  cleanupFilament();
});

console.log('Textured Quad Example');
console.log('====================');
console.log('Demonstrates texture mapping');
console.log('');
