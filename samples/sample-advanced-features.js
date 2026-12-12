#!/usr/bin/env node
/**
 * Advanced Features Example
 *
 * Demonstrates:
 * - Material builder and templates
 * - Buffer builder and helpers
 * - Scene graph (parent-child relationships)
 * - Entity hierarchy
 * - Advanced animations
 */

const { app, BrowserWindow, filament } = require('electron');
const { createCube, createSphere } = require('electron/lib/browser/api/filament-geometry');
const { FPSCounter, degToRad } = require('electron/lib/browser/api/filament-utils');
const { EntityManager } = require('electron/lib/browser/api/filament-entity');
const { MaterialTemplates, Materials } = require('electron/lib/browser/api/filament-material-builder');
const { BufferBuilder, Buffers } = require('electron/lib/browser/api/filament-buffer-builder');

let mainWindow = null;
let engine = null;
let renderer = null;
let scene = null;
let view = null;
let camera = null;
let swapChain = null;

// Entity management
const entityManager = new EntityManager();
let parentEntity = null;
let child1Entity = null;
let child2Entity = null;
let child3Entity = null;

// Animation state
const fpsCounter = new FPSCounter();
let lastTime = Date.now();
let totalTime = 0;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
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
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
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
            line-height: 1.8;
            z-index: 1000;
            min-width: 300px;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
          }
          .stat-label {
            color: #888;
            display: inline-block;
            width: 140px;
          }
          .stat-value {
            color: #00d4ff;
            font-weight: bold;
          }
          h3 {
            margin: 0 0 12px 0;
            color: #00d4ff;
            font-size: 17px;
            border-bottom: 2px solid #00d4ff;
            padding-bottom: 8px;
          }
          .section {
            margin-top: 18px;
            padding-top: 18px;
            border-top: 1px solid #333;
          }
          .entity-item {
            margin: 8px 0;
            padding: 8px;
            background: rgba(0, 212, 255, 0.1);
            border-left: 3px solid #00d4ff;
            border-radius: 4px;
          }
          .child-entity {
            margin-left: 20px;
            border-left-color: #ff6b6b;
          }
        </style>
      </head>
      <body>
        <div id="info">
          <h3>🚀 Advanced Features Demo</h3>
          <div>
            <span class="stat-label">FPS:</span>
            <span class="stat-value" id="fps">0</span>
          </div>
          <div>
            <span class="stat-label">Frame Time:</span>
            <span class="stat-value" id="frametime">0</span> ms
          </div>
          <div class="section">
            <h3>🌳 Scene Graph</h3>
            <div id="scenegraph"></div>
          </div>
          <div class="section">
            <h3>📊 Entity Stats</h3>
            <div id="stats"></div>
          </div>
          <div class="section">
            <h3>🎨 Features</h3>
            <div style="color: #888; font-size: 11px;">
              ✓ Material Templates<br/>
              ✓ Buffer Builders<br/>
              ✓ Scene Graph (Parent-Child)<br/>
              ✓ Entity Hierarchy<br/>
              ✓ Advanced Animations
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
    console.log('='.repeat(60));
    console.log('Initializing Filament Advanced Features Demo');
    console.log('='.repeat(60));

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
      [0, 5, 12],   // eye position (higher and further back)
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
  console.log('\n' + '='.repeat(60));
  console.log('Creating Advanced Scene');
  console.log('='.repeat(60));

  // ========== Material Templates Demo ==========
  console.log('\n📦 Creating Materials...');

  const parentMaterial = Materials.litPBR([0.2, 0.6, 1.0], 0.8, 0.3);
  console.log('  ✓ Parent material (blue metallic):', parentMaterial.name);

  const child1Material = Materials.unlitColor([1.0, 0.3, 0.3]);
  console.log('  ✓ Child 1 material (red unlit):', child1Material.name);

  const child2Material = Materials.litPBR([0.3, 1.0, 0.3], 0.0, 0.8);
  console.log('  ✓ Child 2 material (green rough):', child2Material.name);

  const child3Material = Materials.transparent([1.0, 1.0, 0.3], 0.6);
  console.log('  ✓ Child 3 material (yellow transparent):', child3Material.name);

  // ========== Buffer Builder Demo ==========
  console.log('\n🔧 Creating Buffers...');

  // Create parent entity (large cube)
  const parentGeometry = createCube(2.0);
  const parentVBConfig = Buffers.positionNormalUV(parentGeometry.vertexCount);
  console.log('  ✓ Parent vertex buffer config:', parentVBConfig.attributes.length, 'attributes');

  // Create child entities (smaller spheres)
  const childGeometry = createSphere(0.5, 16, 8);
  const childVBConfig = Buffers.positionColor(childGeometry.vertexCount);
  console.log('  ✓ Child vertex buffer config:', childVBConfig.attributes.length, 'attributes');

  // Validate geometry
  const validation = BufferBuilder.validateGeometry({
    vertices: parentGeometry.vertices,
    indices: parentGeometry.indices,
    vertexCount: parentGeometry.vertexCount,
    indexCount: parentGeometry.indexCount,
    attributes: parentVBConfig.attributes
  });
  console.log('  ✓ Geometry validation:', validation.valid ? 'PASSED' : 'FAILED');
  if (!validation.valid) {
    console.error('    Errors:', validation.errors);
  }

  // ========== Scene Graph Demo ==========
  console.log('\n🌳 Building Scene Graph...');

  // Create parent entity
  parentEntity = entityManager.createEntity('parent-cube');
  entityManager.addTransform(parentEntity, [0, 0, 0], [0, 0, 0], [1, 1, 1]);
  entityManager.addTag(parentEntity, 'parent');
  entityManager.addTag(parentEntity, 'animated');
  console.log('  ✓ Parent entity created:', entityManager.getName(parentEntity));

  // Create child 1 (orbits around parent)
  child1Entity = entityManager.createEntity('child-1-sphere');
  entityManager.addTransform(child1Entity, [3, 0, 0], [0, 0, 0], [1, 1, 1]);
  entityManager.addTag(child1Entity, 'child');
  entityManager.addTag(child1Entity, 'orbiter');
  entityManager.setParent(child1Entity, parentEntity);
  console.log('  ✓ Child 1 created and parented');

  // Create child 2 (orbits around parent, different axis)
  child2Entity = entityManager.createEntity('child-2-sphere');
  entityManager.addTransform(child2Entity, [0, 0, 3], [0, 0, 0], [1, 1, 1]);
  entityManager.addTag(child2Entity, 'child');
  entityManager.addTag(child2Entity, 'orbiter');
  entityManager.setParent(child2Entity, parentEntity);
  console.log('  ✓ Child 2 created and parented');

  // Create child 3 (child of child 1 - grandchild)
  child3Entity = entityManager.createEntity('grandchild-sphere');
  entityManager.addTransform(child3Entity, [1.5, 0, 0], [0, 0, 0], [0.5, 0.5, 0.5]);
  entityManager.addTag(child3Entity, 'grandchild');
  entityManager.setParent(child3Entity, child1Entity);
  console.log('  ✓ Grandchild created (child of child 1)');

  // Add entities to scene
  scene.addEntity(parentEntity);
  scene.addEntity(child1Entity);
  scene.addEntity(child2Entity);
  scene.addEntity(child3Entity);
  console.log('  ✓ All entities added to scene');

  // Print scene graph structure
  console.log('\n📊 Scene Graph Structure:');
  printSceneGraph(parentEntity, 0);

  // Print entity manager stats
  const stats = entityManager.getStats();
  console.log('\n📈 Entity Manager Stats:');
  console.log(`  Entities: ${stats.entityCount}`);
  console.log(`  Transforms: ${stats.transformCount}`);
  console.log(`  Renderables: ${stats.renderableCount}`);
  console.log(`  Parent-Child Relationships: ${stats.parentChildRelationships}`);

  console.log('\n' + '='.repeat(60));
  console.log('Scene creation complete!');
  console.log('Note: Geometry created but not yet uploaded (requires material compilation)');
  console.log('='.repeat(60));
}

function printSceneGraph(entity, depth) {
  const indent = '  '.repeat(depth);
  const name = entityManager.getName(entity) || `Entity ${entity}`;
  const transform = entityManager.getTransform(entity);
  const pos = transform ? transform.position : [0, 0, 0];

  console.log(`${indent}├─ ${name} [${pos[0].toFixed(1)}, ${pos[1].toFixed(1)}, ${pos[2].toFixed(1)}]`);

  const children = entityManager.getChildren(entity);
  for (const child of children) {
    printSceneGraph(child, depth + 1);
  }
}

let renderLoopId = null;

function startRenderLoop() {
  console.log('\n🎬 Starting render loop...');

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
  // Rotate parent around Y axis
  if (parentEntity && entityManager.hasTransform(parentEntity)) {
    entityManager.rotate(parentEntity, [0, deltaTime * 0.5, 0]);

    // Bob up and down
    const transform = entityManager.getTransform(parentEntity);
    if (transform) {
      transform.position[1] = Math.sin(totalTime) * 1.0;
      transform.dirty = true;
    }
  }

  // Children orbit automatically because they're parented!
  // But we can also add local rotation
  if (child1Entity && entityManager.hasTransform(child1Entity)) {
    entityManager.rotate(child1Entity, [0, deltaTime * 2.0, 0]);
  }

  if (child2Entity && entityManager.hasTransform(child2Entity)) {
    entityManager.rotate(child2Entity, [0, -deltaTime * 1.5, 0]);
  }

  // Grandchild spins fast
  if (child3Entity && entityManager.hasTransform(child3Entity)) {
    entityManager.rotate(child3Entity, [0, deltaTime * 4.0, 0]);
  }

  // Update all transformation matrices
  entityManager.getMatrix(parentEntity);
  entityManager.getMatrix(child1Entity);
  entityManager.getMatrix(child2Entity);
  entityManager.getMatrix(child3Entity);
}

function updateUI() {
  if (!mainWindow || mainWindow.isDestroyed()) return;

  const fps = Math.round(fpsCounter.getFPS());
  const frameTime = fpsCounter.getFrameTime().toFixed(2);

  // Get entity transforms
  const parentTransform = entityManager.getTransform(parentEntity);
  const child1Transform = entityManager.getTransform(child1Entity);
  const child2Transform = entityManager.getTransform(child2Entity);
  const child3Transform = entityManager.getTransform(child3Entity);

  const parentRot = parentTransform ? (parentTransform.rotation[1] * 180 / Math.PI) % 360 : 0;
  const child1Rot = child1Transform ? (child1Transform.rotation[1] * 180 / Math.PI) % 360 : 0;
  const child2Rot = child2Transform ? (child2Transform.rotation[1] * 180 / Math.PI) % 360 : 0;
  const child3Rot = child3Transform ? (child3Transform.rotation[1] * 180 / Math.PI) % 360 : 0;

  const stats = entityManager.getStats();

  mainWindow.webContents.executeJavaScript(`
    document.getElementById('fps').textContent = '${fps}';
    document.getElementById('frametime').textContent = '${frameTime}';

    document.getElementById('scenegraph').innerHTML = \`
      <div class="entity-item">
        <strong>Parent Cube</strong><br/>
        Rotation: ${Math.round(parentRot)}°<br/>
        Children: ${entityManager.getChildren(parentEntity).length}
      </div>
      <div class="entity-item child-entity">
        <strong>Child 1 (Sphere)</strong><br/>
        Rotation: ${Math.round(child1Rot)}°<br/>
        Parent: ${entityManager.getParent(child1Entity) || 'none'}
      </div>
      <div class="entity-item child-entity">
        <strong>Child 2 (Sphere)</strong><br/>
        Rotation: ${Math.round(child2Rot)}°<br/>
        Parent: ${entityManager.getParent(child2Entity) || 'none'}
      </div>
      <div class="entity-item child-entity" style="margin-left: 40px;">
        <strong>Grandchild (Sphere)</strong><br/>
        Rotation: ${Math.round(child3Rot)}°<br/>
        Parent: ${entityManager.getParent(child3Entity) || 'none'}
      </div>
    \`;

    document.getElementById('stats').innerHTML = \`
      <div style="margin: 5px 0;">
        <span class="stat-label">Entities:</span>
        <span class="stat-value">${stats.entityCount}</span>
      </div>
      <div style="margin: 5px 0;">
        <span class="stat-label">Transforms:</span>
        <span class="stat-value">${stats.transformCount}</span>
      </div>
      <div style="margin: 5px 0;">
        <span class="stat-label">Relationships:</span>
        <span class="stat-value">${stats.parentChildRelationships}</span>
      </div>
      <div style="margin: 5px 0;">
        <span class="stat-label">Time:</span>
        <span class="stat-value">${totalTime.toFixed(1)}s</span>
      </div>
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
  console.log('\n🧹 Cleaning up...');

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

console.log('Advanced Features Example');
console.log('========================');
console.log('This example demonstrates:');
console.log('- Material templates and builders');
console.log('- Buffer builders and helpers');
console.log('- Scene graph (parent-child relationships)');
console.log('- Entity hierarchy');
console.log('- Advanced animations');
console.log('');
