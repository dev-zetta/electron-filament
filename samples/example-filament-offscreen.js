#!/usr/bin/env node
/**
 * Working Filament Example - Offscreen Rendering to Canvas via Binary IPC
 */

const { app, BrowserWindow } = require('electron');

const WIDTH = 800;
const HEIGHT = 600;
const PIXEL_BYTES = WIDTH * HEIGHT * 4;

let mainWindow = null;
let engine = null;
let renderer = null;
let scene = null;
let view = null;
let camera = null;
let swapChain = null;
let renderLoopId = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: WIDTH,
    height: HEIGHT,
    title: 'Filament Offscreen Rendering',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  const html = `<!DOCTYPE html>
<html>
<head><title>Filament</title></head>
<body style="margin:0;overflow:hidden;background:#000">
  <canvas id="c" width="${WIDTH}" height="${HEIGHT}" style="display:block"></canvas>
  <div id="hud" style="position:absolute;top:8px;left:8px;color:#0f0;font:13px monospace;
       background:rgba(0,0,0,0.6);padding:6px 10px;border-radius:4px;pointer-events:none">
    Initializing Filament...
  </div>
  <script>
    const { ipcRenderer } = require('electron');
    const canvas = document.getElementById('c');
    const ctx = canvas.getContext('2d');
    const hud = document.getElementById('hud');
    const imgData = ctx.createImageData(${WIDTH}, ${HEIGHT});
    const flipped = new Uint8ClampedArray(${PIXEL_BYTES});
    let frames = 0, lastFps = 0, lastTime = performance.now();

    ipcRenderer.on('frame', (_ev, buffer) => {
      const src = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
      const rowBytes = ${WIDTH} * 4;
      for (let y = 0; y < ${HEIGHT}; y++) {
        const srcOff = y * rowBytes;
        const dstOff = (${HEIGHT} - 1 - y) * rowBytes;
        flipped.set(src.subarray(srcOff, srcOff + rowBytes), dstOff);
      }
      imgData.data.set(flipped);
      ctx.putImageData(imgData, 0, 0);
      frames++;
      const now = performance.now();
      if (now - lastTime >= 1000) {
        lastFps = frames;
        frames = 0;
        lastTime = now;
      }
      hud.textContent = 'Filament offscreen | ' + lastFps + ' fps | ${WIDTH}x${HEIGHT}';
    });
  </script>
</body>
</html>`;

  mainWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));

  mainWindow.webContents.once('did-finish-load', () => {
    initFilament();
  });

  mainWindow.on('closed', () => {
    cleanup();
    mainWindow = null;
  });
}

function initFilament() {
  const { filament } = require('electron');

  try {
    engine = filament.createEngine({ backend: 'opengl', featureLevel: 1 });
    renderer = engine.createRenderer();
    scene = engine.createScene();
    view = engine.createView();
    camera = engine.createCamera();
    swapChain = engine.createHeadlessSwapChain(WIDTH, HEIGHT);

    view.setScene(scene);
    view.setCamera(camera);
    view.setViewport(0, 0, WIDTH, HEIGHT);
    view.setPostProcessingEnabled(false);

    camera.setProjection(45, WIDTH / HEIGHT, 0.1, 100);
    camera.lookAt([0, 1.5, 4], [0, 0, 0], [0, 1, 0]);
    camera.setExposure(16.0, 1 / 125, 100);

    const matInstance = engine.getDefaultMaterial().getDefaultInstance();
    const verts = new Float32Array([0.0, 0.8, 0.0, -0.8, -0.4, 0.0, 0.8, -0.4, 0.0]);
    const indices = new Uint16Array([0, 1, 2]);

    const vb = engine.createVertexBuffer({
      vertexCount: 3,
      attributes: [{ name: 'position', type: 'float3', offset: 0, stride: 12 }],
      data: verts,
    });
    const ib = engine.createIndexBuffer({
      indexCount: 3,
      indexType: 'uint16',
      data: indices,
    });

    const entityId = engine.buildRenderable({
      vertexBuffer: vb,
      indexBuffer: ib,
      materialInstance: matInstance,
      indexCount: 3,
    });
    if (entityId > 0) scene.addEntity(entityId);

    startRenderLoop();
  } catch (err) {
    console.error('[filament] Init failed:', err);
  }
}

function startRenderLoop() {
  let readbackInFlight = false;

  function tick() {
    if (!mainWindow || mainWindow.isDestroyed() || !engine || engine.isDestroyed) return;

    try {
      if (!readbackInFlight && renderer.beginFrame(swapChain)) {
        renderer.render(view);
        readbackInFlight = true;
        renderer.readPixels(0, 0, WIDTH, HEIGHT, (pixels) => {
          readbackInFlight = false;
          if (!mainWindow || mainWindow.isDestroyed()) return;
          mainWindow.webContents.send('frame', Buffer.from(pixels.buffer, pixels.byteOffset, pixels.byteLength));
        });
        renderer.endFrame();
      } else if (renderer.beginFrame(swapChain)) {
        renderer.endFrame();
      }
    } catch (err) {
      console.error('[filament] render error:', err);
    }

    renderLoopId = setTimeout(tick, 16);
  }
  tick();
}

function cleanup() {
  if (renderLoopId) {
    clearTimeout(renderLoopId);
    renderLoopId = null;
  }
  if (engine && !engine.isDestroyed) {
    engine.destroy();
  }
  engine = renderer = scene = view = camera = swapChain = null;
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
app.on('before-quit', cleanup);
