#!/usr/bin/env node
/**
 * Basic & Regression Filament Integration Test Suite
 * Tests core functionality, safety checks, and lifetime invariants in Electron
 */

const fs = require('fs');
const { app, filament } = require('electron');

if (process.platform === 'linux' && !process.env.DISPLAY) {
  try {
    const socks = fs
      .readdirSync('/tmp/.X11-unix')
      .filter((f) => /^X\d+$/.test(f));
    if (socks.length > 0) {
      process.env.DISPLAY = `:${socks[0].slice(1)}`;
    }
  } catch {}
}

console.log('=== Filament Integration Test Suite ===\n');

let testsPassed = 0;
let testsFailed = 0;

function test(name, fn) {
  let activeEngines = [];
  const trackEngine = (eng) => {
    activeEngines.push(eng);
    return eng;
  };
  try {
    console.log(`Test: ${name}...`);
    fn(trackEngine);
    console.log('✓ PASSED\n');
    testsPassed++;
  } catch (error) {
    console.error('✗ FAILED:', error.message);
    console.error(error.stack);
    console.log('');
    testsFailed++;
  } finally {
    for (const eng of activeEngines) {
      if (eng && !eng.isDestroyed) {
        try {
          eng.destroy();
        } catch {}
      }
    }
  }
}

app.whenReady().then(() => {
  // Test 1: API export & sub-helpers
  test('Filament API export and helpers', () => {
    if (!filament || typeof filament.createEngine !== 'function') {
      throw new Error('filament.createEngine is not available');
    }
    if (!filament.geometry || typeof filament.geometry.createCube !== 'function') {
      throw new Error('filament.geometry.createCube is not available');
    }
    if (!filament.utils || !filament.entity || !filament.materialBuilder || !filament.bufferBuilder) {
      throw new Error('filament helper namespaces are missing');
    }
  });

  // Test 2: Engine creation with OpenGL backend
  test('Engine creation with OpenGL backend', (track) => {
    const engine = track(filament.createEngine({ backend: 'opengl' }));
    if (!engine) throw new Error('Engine is null');
    if (engine.isDestroyed) throw new Error('Engine is destroyed');
    engine.destroy();
  });

  // Test 3: Engine creation with feature level
  test('Engine creation with feature level', (track) => {
    const engine = track(filament.createEngine({ backend: 'opengl', featureLevel: 1 }));
    if (!engine) throw new Error('Engine is null');
    engine.destroy();
  });

  // Test 4: Renderer creation
  test('Renderer creation', (track) => {
    const engine = track(filament.createEngine({ backend: 'opengl' }));
    const renderer = engine.createRenderer();
    if (!renderer) throw new Error('Renderer is null');
  });

  // Test 5: Scene creation
  test('Scene creation', (track) => {
    const engine = track(filament.createEngine({ backend: 'opengl' }));
    const scene = engine.createScene();
    if (!scene) throw new Error('Scene is null');
  });

  // Test 6: View creation
  test('View creation', (track) => {
    const engine = track(filament.createEngine({ backend: 'opengl' }));
    const view = engine.createView();
    if (!view) throw new Error('View is null');
  });

  // Test 7: Camera creation and TypedArray lookAt
  test('Camera creation and zero-alloc TypedArray lookAt', (track) => {
    const engine = track(filament.createEngine({ backend: 'opengl' }));
    const camera = engine.createCamera();
    if (!camera) throw new Error('Camera is null');
    camera.setProjection(45, 16 / 9, 0.1, 100);
    camera.lookAt([0, 0, 5], [0, 0, 0], [0, 1, 0]);
    camera.lookAt(new Float32Array([0, 2, 5]), new Float32Array([0, 0, 0]), new Float32Array([0, 1, 0]));
    camera.setProjectionOrtho(-10, 10, -10, 10, 0.1, 100);
    camera.setExposure(16.0, 1 / 125, 100);
  });

  // Test 8: View configuration
  test('View configuration', (track) => {
    const engine = track(filament.createEngine({ backend: 'opengl' }));
    const scene = engine.createScene();
    const camera = engine.createCamera();
    const view = engine.createView();

    view.setScene(scene);
    view.setCamera(camera);
    view.setViewport(0, 0, 800, 600);
    view.setPostProcessingEnabled(false);
  });

  // Test 9: Real native entity creation & scene management
  test('Native entity creation and scene management', (track) => {
    const engine = track(filament.createEngine({ backend: 'opengl' }));
    const scene = engine.createScene();
    const entityId = engine.createEntity();
    if (!entityId || entityId <= 0) throw new Error('Invalid native entityId');
    scene.addEntity(entityId);
    scene.removeEntity(entityId);
    engine.destroyEntity(entityId);
  });

  // Test 10: Geometry, VertexBuffer, IndexBuffer, Renderable & Transform composition
  test('Geometry + Buffer upload + Renderable + TRS TransformManager', (track) => {
    const engine = track(filament.createEngine({ backend: 'opengl' }));
    const scene = engine.createScene();
    const cube = filament.geometry.createCube(2.0);

    const vb = engine.createVertexBuffer({
      vertexCount: cube.vertexCount,
      attributes: cube.attributes,
      data: cube.vertices
    });
    const ib = engine.createIndexBuffer({
      indexCount: cube.indexCount,
      indexType: 'uint16',
      data: cube.indices
    });
    const matInst = engine.getDefaultMaterial().getDefaultInstance();
    const entity = engine.buildRenderable({
      vertexBuffer: vb,
      indexBuffer: ib,
      materialInstance: matInst,
      indexCount: cube.indexCount
    });
    if (!entity) throw new Error('Failed to build renderable');
    scene.addEntity(entity);

    const tm = engine.getTransformManager();
    tm.setPosition(entity, 1, 2, 3);
    tm.setRotation(entity, 0.1, 0.2, 0.3);
    tm.setScale(entity, 2, 2, 2);
    tm.setTransform(entity, filament.utils.mat4Identity());
  });

  // Test 11: BufferBuilder.interleave + setBufferAt
  test('BufferBuilder.interleave compatibility with setBufferAt', (track) => {
    const engine = track(filament.createEngine({ backend: 'opengl' }));
    const { BufferBuilder } = filament.bufferBuilder;
    const attrs = [
      { attribute: 'position', type: 'float3' },
      { attribute: 'color', type: 'ubyte4', normalized: true }
    ];
    const interleaved = BufferBuilder.interleave(3, attrs, {
      position: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
      color: new Uint8Array([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255])
    });
    const vb = engine.createVertexBuffer({ vertexCount: 3, attributes: attrs });
    vb.setBufferAt(0, interleaved);
  });

  // Test 12: MaterialSourceBuilder valid Filament .mat generation
  test('MaterialSourceBuilder valid .mat syntax', () => {
    const { MaterialTemplates, MaterialSourceBuilder } = filament.materialBuilder;
    const src = MaterialSourceBuilder.generate(MaterialTemplates.textured(true));
    if (src.includes('blendingMode')) {
      throw new Error('Generated obsolete blendingMode instead of blending');
    }
    if (!src.includes('requires : [ uv0 ]')) {
      throw new Error('Missing requires : [ uv0 ]');
    }
    const matClose = src.indexOf('\n}\n');
    const fragOpen = src.indexOf('fragment {');
    if (matClose === -1 || fragOpen < matClose) {
      throw new Error('fragment block must be top-level outside material {}');
    }
  });

  // Test 13: Engine destruction & child wrapper use-after-destroy safety
  test('Child wrapper safety after engine.destroy()', (track) => {
    const engine = track(filament.createEngine({ backend: 'opengl' }));
    const renderer = engine.createRenderer();
    const scene = engine.createScene();
    const view = engine.createView();
    const camera = engine.createCamera();
    const surface = engine.createRenderSurface(64, 64);
    const swapChain = surface.getSwapChain();
    const vb = engine.createVertexBuffer({
      vertexCount: 3,
      attributes: [{ name: 'position', type: 'float3' }]
    });

    engine.destroy();
    if (!engine.isDestroyed) throw new Error('Engine should report isDestroyed');

    // None of these surviving child calls may crash or UAF after engine.destroy():
    if (renderer.beginFrame(swapChain) !== false) {
      throw new Error('beginFrame after destroy must return false');
    }
    renderer.render(view);
    renderer.endFrame();
    scene.addEntity(1);
    camera.lookAt([0, 0, 5], [0, 0, 0], [0, 1, 0]);
    surface.destroy();

    let threw = false;
    try {
      vb.setBufferAt(0, new Float32Array(9));
    } catch {
      threw = true;
    }
    if (!threw) {
      throw new Error('setBufferAt after engine.destroy() should throw cleanly');
    }
  });

  // Test 14: Type-confusion protection on gin wrappers
  test('Type-confusion protection across wrapper methods', (track) => {
    const engine = track(filament.createEngine({ backend: 'opengl' }));
    const renderer = engine.createRenderer();
    const scene = engine.createScene();

    // Passing a FilamentScene where a FilamentSwapChain is expected must not crash:
    let safe = false;
    try {
      const ok = renderer.beginFrame(scene);
      safe = ok === false;
    } catch {
      safe = true;
    }
    if (!safe) {
      throw new Error('Passing wrong wrapper type to beginFrame did not reject safely');
    }
  });

  // Test 15: Multiple engines
  test('Multiple engine instances', (track) => {
    const engine1 = track(filament.createEngine({ backend: 'opengl' }));
    const engine2 = track(filament.createEngine({ backend: 'opengl' }));
    if (!engine1 || !engine2) throw new Error('Failed to create engines');
  });

  // Test 16: Opt-in Vulkan backend
  if (process.env.FILAMENT_TEST_VULKAN === '1') {
    test('Vulkan backend', (track) => {
      const engine = track(filament.createEngine({ backend: 'vulkan' }));
      if (!engine) throw new Error('Vulkan engine is null');
    });
  } else {
    console.log('Skipping Vulkan backend test (set FILAMENT_TEST_VULKAN=1 to run)\n');
  }

  // Test 17: Error handling - invalid backend
  test('Error handling - invalid backend', () => {
    let caught = false;
    try {
      filament.createEngine({ backend: 'invalid' });
    } catch (error) {
      caught = error.message.includes('Invalid backend');
    }
    if (!caught) throw new Error('Should have thrown Invalid backend error');
  });

  // Test 18: Error handling - invalid feature level
  test('Error handling - invalid feature level', () => {
    let caught = false;
    try {
      filament.createEngine({ featureLevel: 5 });
    } catch (error) {
      caught = error.message.includes('Feature level');
    }
    if (!caught) throw new Error('Should have thrown Feature level error');
  });

  // Test 19: Error handling - engine use after destroy
  test('Error handling - engine use after destroy', (track) => {
    const engine = track(filament.createEngine({ backend: 'opengl' }));
    engine.destroy();
    let caught = false;
    try {
      engine.createRenderer();
    } catch (error) {
      caught = error.message.includes('destroyed');
    }
    if (!caught) throw new Error('Should have thrown destroyed error');
  });

  // Test 20: Error handling - corrupt or outdated .filamat throws JS Error instead of SIGABRT
  test('Error handling - corrupt or version-mismatched .filamat package', (track) => {
    const engine = track(filament.createEngine({ backend: 'opengl' }));
    let caughtCorrupt = false;
    try {
      engine.createMaterial(Buffer.from('not-a-valid-filamat-package'));
    } catch (error) {
      caughtCorrupt =
        error.message.includes('filamat') || error.message.includes('Corrupt');
    }
    if (!caughtCorrupt) {
      throw new Error('Should have rejected corrupt .filamat buffer');
    }

    const rootDir = require('path').resolve(__dirname, '..');
    const oldMatPath = require('path').join(
      rootDir,
      'filament/filament/test/test_material.filamat',
    );
    if (fs.existsSync(oldMatPath)) {
      let caughtVersion = false;
      try {
        engine.createMaterial(fs.readFileSync(oldMatPath));
      } catch (error) {
        caughtVersion = error.message.includes('Material version mismatch');
      }
      if (!caughtVersion) {
        throw new Error('Should have rejected mismatched MATERIAL_VERSION');
      }
    }
  });

  // Test 21: Engine shutdown automatically tears down live MaterialInstances, Materials, RenderTargets, and Textures in dependency order
  test('Engine destroy with live MaterialInstances, Materials, RenderSurface, and Textures', () => {
    const engine = filament.createEngine({ backend: 'opengl' });
    const surface = engine.createRenderSurface(128, 128);
    const renderer = engine.createRenderer();
    const scene = engine.createScene();
    const view = engine.createView();
    const camera = engine.createCamera();
    view.setRenderTarget(surface);
    view.setScene(scene);
    view.setCamera(camera);

    const matData = fs.readFileSync(
      require('path').join(require('path').resolve(__dirname, '..'), 'materials', 'unlit_color.filamat'),
    );
    const mat = engine.createMaterial(matData);
    const inst = mat.createInstance();
    inst.setFloat4Parameter('color', [1, 0, 0, 1]);

    const tex = engine.createTexture({
      width: 4,
      height: 4,
      levels: 1,
      format: 'rgba8',
    });
    tex.setImage(0, new Uint8Array(4 * 4 * 4));

    const vb = engine.createVertexBuffer({
      vertexCount: 3,
      attributes: [{ name: 'position', type: 'float3', offset: 0, stride: 12 }],
      data: new Float32Array(9),
    });
    const ib = engine.createIndexBuffer({
      indexCount: 3,
      indexType: 'uint16',
      data: new Uint16Array([0, 1, 2]),
    });
    const ent = engine.buildRenderable({
      vertexBuffer: vb,
      indexBuffer: ib,
      materialInstance: inst,
      indexCount: 3,
    });
    scene.addEntity(ent);
    engine.setSkybox(0.1, 0.2, 0.3, 1.0);
    scene.setSkybox();

    // Intentionally destroy engine directly WITHOUT calling .destroy() on child wrappers!
    engine.destroy();
    if (!engine.isDestroyed) {
      throw new Error('Expected engine.isDestroyed === true');
    }

    // Calling .destroy() on surviving child wrappers afterwards must be safe no-ops
    inst.destroy();
    mat.destroy();
    tex.destroy();
    vb.destroy();
    ib.destroy();
    view.destroy();
    scene.destroy();
    renderer.destroy();
    camera.destroy();
    surface.destroy();
  });

  // Test 22: Hardware child-window SwapChain, leak-free IBL/Skybox updates, and zero-alloc ring-buffer readPixels
  test('Child-window hardware SwapChain, IBL/Skybox hot-swap, and preallocated readPixels target', () => {
    const { BrowserWindow } = require('electron');
    const win = new BrowserWindow({ width: 256, height: 256, show: false });
    const engine = filament.createEngine({ backend: 'opengl' });
    const renderer = engine.createRenderer();
    const scene = engine.createScene();
    const view = engine.createView();
    const camera = engine.createCamera();
    view.setScene(scene);
    view.setCamera(camera);

    // Rapid IBL + Skybox hot-swaps while bound to an active Scene
    const sh = new Float32Array(27).fill(0.25);
    engine.setIndirectLight(sh, 20000);
    scene.setIndirectLight();
    engine.setSkybox(0.1, 0.2, 0.3, 1.0);
    scene.setSkybox();
    for (let i = 0; i < 10; i++) {
      engine.setIndirectLight(sh, 20000 + i * 1000);
      engine.setSkybox(0.1 + i * 0.02, 0.2, 0.3, 1.0);
    }

    // Hardware X11 child-window SwapChain lifecycle
    const hwSwap = engine.createChildWindowSwapChain(win, { x: 8, y: 8, width: 128, height: 128 });
    view.setViewport(0, 0, 128, 128);
    if (renderer.beginFrame(hwSwap)) {
      renderer.render(view);
      renderer.endFrame();
    }
    hwSwap.setBounds(16, 16, 160, 120);
    hwSwap.setVisible(false);
    hwSwap.setVisible(true);
    hwSwap.destroy();

    // Pre-allocated targetBuffer validation + live RenderSurface.resize() SwapChain rebind
    const surface = engine.createRenderSurface(32, 32);
    const surfSwap = surface.getSwapChain();
    view.setRenderTarget(surface);
    view.setViewport(0, 0, 32, 32);
    const targetBuf = new Uint8Array(32 * 32 * 4);
    if (!renderer.beginFrame(surfSwap)) {
      throw new Error('Expected beginFrame(surfSwap) === true before resize');
    }
    renderer.render(view);
    renderer.readPixelsFromRenderTarget(surface, 0, 0, 32, 32, () => {}, targetBuf);
    renderer.endFrame();

    // Resize surface and verify EXISTING surfSwap handle remains valid (no freeze after unmaximize/resize!)
    surface.resize(64, 48);
    view.setViewport(0, 0, 64, 48);
    const resizedBuf = new Uint8Array(64 * 48 * 4);
    if (!renderer.beginFrame(surfSwap)) {
      throw new Error('Expected existing surfSwap wrapper to remain valid after surface.resize(64, 48)');
    }
    renderer.render(view);
    renderer.readPixelsFromRenderTarget(surface, 0, 0, 64, 48, () => {}, resizedBuf);
    renderer.endFrame();
    engine.flushAndWait();

    surface.destroy();
    engine.destroy();
    win.destroy();
  });

  console.log('=================================');
  console.log(`Tests Passed: ${testsPassed}`);
  console.log(`Tests Failed: ${testsFailed}`);
  console.log('=================================');

  if (testsFailed > 0) {
    console.log('\n❌ Some tests failed');
    app.exit(1);
  } else {
    console.log('\n✅ All tests passed!');
    app.exit(0);
  }
});
