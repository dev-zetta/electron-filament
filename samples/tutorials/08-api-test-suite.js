#!/usr/bin/env node
/**
 * API Test Suite - Filament + Electron Example
 *
 * Comprehensive test of all API features:
 * - Engine creation and configuration
 * - Resource creation (renderer, scene, view, camera)
 * - Geometry builders
 * - Entity management
 * - Transform operations
 * - Material builders
 * - Buffer builders
 * - Utility functions
 */

const { app, BrowserWindow } = require('electron');
const { filament } = require('electron');
const { createCube, createSphere, createPlane, createCylinder } = require('electron/lib/browser/api/filament-geometry');
const { Materials } = require('electron/lib/browser/api/filament-material-builder');
const { BufferBuilder, Buffers } = require('electron/lib/browser/api/filament-buffer-builder');
const { EntityManager } = require('electron/lib/browser/api/filament-entity');
const {
  FPSCounter,
  mat4Identity,
  mat4Translation,
  mat4RotationY,
  mat4Multiply,
  vec3Normalize,
  degToRad,
  rgbToLinear
} = require('electron/lib/browser/api/filament-utils');

let mainWindow = null;
let testResults = [];

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1024,
    height: 768,
    title: 'API Test Suite - Filament',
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
            font-family: 'Courier New', monospace;
            color: #fff;
            padding: 20px;
          }
          h2 {
            color: #00d4ff;
            border-bottom: 2px solid #00d4ff;
            padding-bottom: 10px;
          }
          .test {
            margin: 10px 0;
            padding: 10px;
            background: rgba(0, 0, 0, 0.5);
            border-left: 4px solid #888;
            border-radius: 4px;
          }
          .test.pass {
            border-left-color: #0f0;
          }
          .test.fail {
            border-left-color: #f00;
          }
          .test-name {
            font-weight: bold;
          }
          .test-result {
            margin-top: 5px;
            font-size: 12px;
            color: #888;
          }
          .summary {
            margin-top: 30px;
            padding: 20px;
            background: rgba(0, 212, 255, 0.1);
            border: 2px solid #00d4ff;
            border-radius: 8px;
          }
          .pass-count { color: #0f0; }
          .fail-count { color: #f00; }
        </style>
      </head>
      <body>
        <h2>🧪 API Test Suite</h2>
        <div id="tests"></div>
        <div id="summary" class="summary"></div>
      </body>
    </html>
  `);

  mainWindow.webContents.on('did-finish-load', () => {
    runTests();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

async function runTests() {
  console.log('='.repeat(60));
  console.log('API Test Suite - Starting');
  console.log('='.repeat(60));

  // Test categories
  await testGeometryBuilders();
  await testMaterialBuilders();
  await testBufferBuilders();
  await testEntityManagement();
  await testUtilities();
  await testFilamentAPI();

  // Display results
  displayResults();
}

async function testGeometryBuilders() {
  console.log('\n📦 Testing Geometry Builders...');

  test('Create Cube', () => {
    const cube = createCube(1.0);
    assert(cube.vertexCount > 0, 'Cube has vertices');
    assert(cube.indexCount > 0, 'Cube has indices');
    assert(cube.vertices instanceof Float32Array, 'Vertices are Float32Array');
    assert(cube.indices instanceof Uint16Array, 'Indices are Uint16Array');
  });

  test('Create Sphere', () => {
    const sphere = createSphere(1.0, 32, 16);
    assert(sphere.vertexCount > 0, 'Sphere has vertices');
    assert(sphere.indexCount > 0, 'Sphere has indices');
  });

  test('Create Plane', () => {
    const plane = createPlane(10, 10, 2, 2);
    assert(plane.vertexCount > 0, 'Plane has vertices');
    assert(plane.indexCount > 0, 'Plane has indices');
  });

  test('Create Cylinder', () => {
    const cylinder = createCylinder(1.0, 1.0, 2.0, 32);
    assert(cylinder.vertexCount > 0, 'Cylinder has vertices');
    assert(cylinder.indexCount > 0, 'Cylinder has indices');
  });
}

async function testMaterialBuilders() {
  console.log('\n🎨 Testing Material Builders...');

  test('Create Unlit Color Material', () => {
    const config = Materials.unlitColor([1, 0, 0]);
    assert(config.name === 'unlit-color', 'Correct material name');
    assert(config.shadingModel === 'unlit', 'Correct shading model');
  });

  test('Create PBR Material', () => {
    const config = Materials.litPBR([0.8, 0.8, 0.8], 1.0, 0.4);
    assert(config.name === 'lit-pbr', 'Correct material name');
    assert(config.shadingModel === 'lit', 'Correct shading model');
  });

  test('Create Transparent Material', () => {
    const config = Materials.transparent([1, 1, 1], 0.5);
    assert(config.blendMode === 'transparent', 'Correct blend mode');
  });
}

async function testBufferBuilders() {
  console.log('\n🔧 Testing Buffer Builders...');

  test('Create Vertex Buffer Config', () => {
    const config = Buffers.positionNormalUV(100);
    assert(config.vertexCount === 100, 'Correct vertex count');
    assert(config.attributes.length === 3, 'Has 3 attributes');
  });

  test('Calculate Stride', () => {
    const stride = BufferBuilder.calculateStride([
      { attribute: 'position', type: 'float3' },
      { attribute: 'color', type: 'ubyte4' }
    ]);
    assert(stride === 16, 'Correct stride calculation');
  });

  test('Validate Geometry', () => {
    const cube = createCube(1.0);
    const result = BufferBuilder.validateGeometry({
      vertices: cube.vertices,
      indices: cube.indices,
      vertexCount: cube.vertexCount,
      indexCount: cube.indexCount,
      attributes: [{ attribute: 'position', type: 'float3' }]
    });
    assert(result.valid, 'Geometry is valid');
  });
}

async function testEntityManagement() {
  console.log('\n🎯 Testing Entity Management...');

  const entityManager = new EntityManager();

  test('Create Entity', () => {
    const entity = entityManager.createEntity('test-entity');
    assert(entity > 0, 'Entity ID is valid');
    assert(entityManager.hasEntity(entity), 'Entity exists');
  });

  test('Add Transform', () => {
    const entity = entityManager.createEntity('transform-test');
    entityManager.addTransform(entity, [1, 2, 3], [0, 0, 0], [1, 1, 1]);
    assert(entityManager.hasTransform(entity), 'Entity has transform');
    const transform = entityManager.getTransform(entity);
    assert(transform.position[0] === 1, 'Correct position');
  });

  test('Parent-Child Relationship', () => {
    const parent = entityManager.createEntity('parent');
    const child = entityManager.createEntity('child');
    entityManager.addTransform(parent, [0, 0, 0]);
    entityManager.addTransform(child, [1, 0, 0]);
    entityManager.setParent(child, parent);
    assert(entityManager.getParent(child) === parent, 'Parent set correctly');
    assert(entityManager.getChildren(parent).includes(child), 'Child in parent list');
  });

  test('Tag System', () => {
    const entity = entityManager.createEntity('tagged');
    entityManager.addTag(entity, 'test-tag');
    assert(entityManager.hasTag(entity, 'test-tag'), 'Tag added');
    const found = entityManager.findEntitiesWithTag('test-tag');
    assert(found.includes(entity), 'Entity found by tag');
  });

  entityManager.clear();
}

async function testUtilities() {
  console.log('\n🛠️ Testing Utilities...');

  test('Matrix Identity', () => {
    const mat = mat4Identity();
    assert(mat.length === 16, 'Matrix has 16 elements');
    assert(mat[0] === 1 && mat[5] === 1 && mat[10] === 1 && mat[15] === 1, 'Identity matrix');
  });

  test('Matrix Translation', () => {
    const mat = mat4Translation(1, 2, 3);
    assert(mat[12] === 1 && mat[13] === 2 && mat[14] === 3, 'Translation values correct');
  });

  test('Matrix Multiplication', () => {
    const a = mat4Translation(1, 0, 0);
    const b = mat4Translation(0, 1, 0);
    const c = mat4Multiply(a, b);
    assert(c.length === 16, 'Result is 4x4 matrix');
  });

  test('Vector Normalize', () => {
    const v = vec3Normalize([3, 4, 0]);
    const length = Math.sqrt(v[0]*v[0] + v[1]*v[1] + v[2]*v[2]);
    assert(Math.abs(length - 1.0) < 0.001, 'Vector is normalized');
  });

  test('Degree to Radian', () => {
    const rad = degToRad(180);
    assert(Math.abs(rad - Math.PI) < 0.001, 'Correct conversion');
  });

  test('RGB to Linear', () => {
    const linear = rgbToLinear({ r: 128, g: 128, b: 128 });
    assert(linear[0] < 0.5 && !Number.isNaN(linear[0]), 'Gamma correction applied');
  });

  test('FPS Counter', () => {
    const fps = new FPSCounter();
    fps.update(0.016); // 60 FPS
    fps.update(0.016);
    fps.update(0.016);
    const fpsValue = fps.getFPS();
    assert(fpsValue > 0, 'FPS calculated');
  });
}

async function testFilamentAPI() {
  console.log('\n⚡ Testing Filament API...');

  test('Engine Creation', () => {
    try {
      const engine = filament.createEngine({ backend: 'opengl' });
      assert(engine !== null, 'Engine created');
      assert(!engine.isDestroyed, 'Engine not destroyed');
      engine.destroy();
      assert(engine.isDestroyed, 'Engine destroyed');
    } catch (error) {
      throw new Error(`Engine creation failed: ${error.message}`);
    }
  });

  // Note: More Filament API tests would require actual rendering context
}

function test(name, fn) {
  try {
    fn();
    testResults.push({ name, passed: true, error: null });
    console.log(`  ✓ ${name}`);
  } catch (error) {
    testResults.push({ name, passed: false, error: error.message });
    console.log(`  ✗ ${name}: ${error.message}`);
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

function displayResults() {
  const passed = testResults.filter(t => t.passed).length;
  const failed = testResults.filter(t => !t.passed).length;
  const total = testResults.length;

  console.log('\n' + '='.repeat(60));
  console.log('Test Results');
  console.log('='.repeat(60));
  console.log(`Total: ${total}`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log('='.repeat(60));

  if (mainWindow && !mainWindow.isDestroyed()) {
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const testsHTML = testResults.map(t => `
      <div class="test ${t.passed ? 'pass' : 'fail'}">
        <div class="test-name">${t.passed ? '✓' : '✗'} ${esc(t.name)}</div>
        ${t.error ? `<div class="test-result">Error: ${esc(t.error)}</div>` : ''}
      </div>
    `).join('');

    const summaryHTML = `
      <h3>Summary</h3>
      <div>Total Tests: <strong>${total}</strong></div>
      <div>Passed: <strong class="pass-count">${passed}</strong></div>
      <div>Failed: <strong class="fail-count">${failed}</strong></div>
      <div>Success Rate: <strong>${((passed/total)*100).toFixed(1)}%</strong></div>
    `;

    mainWindow.webContents.executeJavaScript(`
      document.getElementById('tests').innerHTML = ${JSON.stringify(testsHTML)};
      document.getElementById('summary').innerHTML = ${JSON.stringify(summaryHTML)};
    `).catch(() => {});
  }
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

console.log('API Test Suite');
console.log('=============');
console.log('Comprehensive API testing');
