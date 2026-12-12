#!/usr/bin/env node
/**
 * Scene Graph - Filament + Electron Example
 *
 * Demonstrates hierarchical transforms with parent-child relationships:
 * - Parent object with children
 * - Children inherit parent transforms
 * - Multi-level hierarchy (grandchildren)
 * - Independent local transforms
 */

const { app, BrowserWindow, filament } = require('electron');
const { createCube } = require('electron/lib/browser/api/filament-geometry');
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
let parentEntity = null;
let child1Entity = null;
let child2Entity = null;
let grandchildEntity = null;

const fpsCounter = new FPSCounter();
let lastTime = Date.now();
let totalTime = 0;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1024,
    height: 768,
    title: 'Scene Graph - Filament',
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
            min-width: 320px;
          }
          h3 {
            margin: 0 0 12px 0;
            color: #00d4ff;
            border-bottom: 2px solid #00d4ff;
            padding-bottom: 8px;
          }
          .node {
            margin: 8px 0;
            padding: 10px;
            background: rgba(0, 212, 255, 0.1);
            border-left: 3px solid #00d4ff;
            border-radius: 4px;
          }
          .child {
            margin-left: 20px;
            border-left-color: #ff6b6b;
          }
          .grandchild {
            margin-left: 40px;
            border-left-color: #ffd93d;
          }
          .node-name {
            font-weight: bold;
            color: #00d4ff;
          }
          .node-info {
            font-size: 11px;
            color: #888;
            margin-top: 5px;
          }
        </style>
      </head>
      <body>
        <div id="info">
          <h3>🌳 Scene Graph</h3>
          <div style="margin-bottom: 15px;">
            <div style="color: #888; font-size: 11px;">FPS</div>
            <div style="color: #00d4ff; font-weight: bold; font-size: 20px;" id="fps">0</div>
          </div>

          <div style="margin-bottom: 15px; color: #888; font-size: 11px;">
            Hierarchy Structure:
          </div>

          <div class="node">
            <div class="node-name">Parent (Cube)</div>
            <div class="node-info">Rotates + Bobs</div>
          </div>

          <div class="node child">
            <div class="node-name">Child 1 (Sphere)</div>
            <div class="node-info">Orbits parent + Spins</div>
          </div>

          <div class="node child">
            <div class="node-name">Child 2 (Sphere)</div>
            <div class="node-info">Orbits parent + Spins</div>
          </div>

          <div class="node grandchild">
            <div class="node-name">Grandchild (Sphere)</div>
            <div class="node-info">Child of Child 1 + Fast spin</div>
          </div>

          <div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid #333; color: #888; font-size: 11px;">
            Children move with parent!<br/>
            Grandchild inherits all transforms.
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
  console.log('Creating scene graph...');

  // Create parent (cube at center)
  parentEntity = entityManager.createEntity('parent-cube');
  entityManager.addTransform(parentEntity, [0, 0, 0], [0, 0, 0], [1.5, 1.5, 1.5]);
  entityManager.addTag(parentEntity, 'parent');
  scene.addEntity(parentEntity);
  console.log('✓ Parent created');

  // Create child 1 (sphere orbiting parent)
  child1Entity = entityManager.createEntity('child-1-sphere');
  entityManager.addTransform(child1Entity, [3, 0, 0], [0, 0, 0], [0.8, 0.8, 0.8]);
  entityManager.setParent(child1Entity, parentEntity);
  entityManager.addTag(child1Entity, 'child');
  scene.addEntity(child1Entity);
  console.log('✓ Child 1 created and parented');

  // Create child 2 (sphere orbiting parent, opposite side)
  child2Entity = entityManager.createEntity('child-2-sphere');
  entityManager.addTransform(child2Entity, [-3, 0, 0], [0, 0, 0], [0.8, 0.8, 0.8]);
  entityManager.setParent(child2Entity, parentEntity);
  entityManager.addTag(child2Entity, 'child');
  scene.addEntity(child2Entity);
  console.log('✓ Child 2 created and parented');

  // Create grandchild (child of child 1)
  grandchildEntity = entityManager.createEntity('grandchild-sphere');
  entityManager.addTransform(grandchildEntity, [1.5, 0, 0], [0, 0, 0], [0.4, 0.4, 0.4]);
  entityManager.setParent(grandchildEntity, child1Entity);
  entityManager.addTag(grandchildEntity, 'grandchild');
  scene.addEntity(grandchildEntity);
  console.log('✓ Grandchild created (child of child 1)');

  // Create geometries
  const cubeGeometry = createCube(1.0);
  const sphereGeometry = createSphere(0.5, 32, 16);

  console.log('✓ Scene graph created');
  console.log('\nHierarchy:');
  console.log('  Parent (Cube)');
  console.log('  ├─ Child 1 (Sphere)');
  console.log('  │  └─ Grandchild (Sphere)');
  console.log('  └─ Child 2 (Sphere)');

  const stats = entityManager.getStats();
  console.log(`\nStats:`);
  console.log(`  Entities: ${stats.entityCount}`);
  console.log(`  Parent-Child Relationships: ${stats.parentChildRelationships}`);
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

      // Animate parent (rotate + bob)
      if (parentEntity) {
        entityManager.rotate(parentEntity, [0, deltaTime * 0.5, 0]);
        const transform = entityManager.getTransform(parentEntity);
        if (transform) {
          transform.position[1] = Math.sin(totalTime) * 1.0;
          transform.dirty = true;
        }
      }

      // Animate child 1 (local rotation)
      if (child1Entity) {
        entityManager.rotate(child1Entity, [0, deltaTime * 2.0, 0]);
      }

      // Animate child 2 (local rotation, opposite direction)
      if (child2Entity) {
        entityManager.rotate(child2Entity, [0, -deltaTime * 1.5, 0]);
      }

      // Animate grandchild (fast spin)
      if (grandchildEntity) {
        entityManager.rotate(grandchildEntity, [0, deltaTime * 4.0, 0]);
      }

      // Update all matrices (including world matrices)
      [parentEntity, child1Entity, child2Entity, grandchildEntity].forEach(entity => {
        if (entity) {
          entityManager.getMatrix(entity);
          entityManager.getWorldMatrix(entity); // Includes parent transforms
        }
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

console.log('Scene Graph Example');
console.log('==================');
console.log('Demonstrates hierarchical transforms');
console.log('Children inherit parent transforms');
