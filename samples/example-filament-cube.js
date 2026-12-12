/**
 * Filament Rotating Cube — animated 3D cube rendered by Filament in Electron
 *
 * Usage:
 *   ./electron-chromium/src/out/Testing/electron example-filament-cube.js
 */

const { app, BrowserWindow } = require('electron');

const W = 800;
const H = 600;
const PIXEL_BYTES = W * H * 4;

let activeEngine = null;
let activeSurface = null;
let loopTimer = null;

function cleanup() {
  if (loopTimer) {
    clearTimeout(loopTimer);
    loopTimer = null;
  }
  if (activeSurface) {
    try { activeSurface.destroy(); } catch {}
    activeSurface = null;
  }
  if (activeEngine && !activeEngine.isDestroyed) {
    try { activeEngine.destroy(); } catch {}
  }
  activeEngine = null;
}

app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: W,
    height: H,
    title: 'Filament — Rotating Cube',
    webPreferences: {
      contextIsolation: false,
      nodeIntegration: true,
    },
  });

  const html = `<!DOCTYPE html><html><body style="margin:0;overflow:hidden;background:#000">
<canvas id="c" width="${W}" height="${H}" style="display:block"></canvas>
<div id="hud" style="position:fixed;top:6px;left:8px;color:#0f0;
     font:13px monospace;background:rgba(0,0,0,.6);padding:4px 8px;
     border-radius:3px;pointer-events:none">initializing…</div>
<script>
const {ipcRenderer} = require('electron');
const c = document.getElementById('c');
const ctx = c.getContext('2d');
const hud = document.getElementById('hud');
let n = 0, t0 = performance.now(), fps = 0;

const imgData = ctx.createImageData(${W}, ${H});

ipcRenderer.on('frame', (_event, buffer) => {
  const src = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  imgData.data.set(src);
  ctx.putImageData(imgData, 0, 0);

  n++;
  const now = performance.now();
  if (now - t0 >= 1000) { fps = n; n = 0; t0 = now; }
  hud.textContent = 'Filament Cube | ' + fps + ' fps | ${W}×${H}';
});
</script></body></html>`;

  win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  win.webContents.once('did-finish-load', () => {
    try {
      initAndRender(win);
    } catch (e) {
      console.error('INIT ERROR:', e);
    }
  });
  win.on('closed', () => {
    cleanup();
    app.quit();
  });
});

app.on('before-quit', cleanup);
app.on('window-all-closed', () => app.quit());

function initAndRender(win) {
  const { filament } = require('electron');

  const engine = filament.createEngine({ backend: 'opengl', featureLevel: 1 });
  activeEngine = engine;
  const renderer = engine.createRenderer();
  const scene = engine.createScene();
  const view = engine.createView();
  const camera = engine.createCamera();
  const surface = engine.createRenderSurface(W, H);
  activeSurface = surface;
  const swapChain = surface.getSwapChain();

  view.setRenderTarget(surface);
  view.setScene(scene);
  view.setCamera(camera);
  view.setViewport(0, 0, W, H);
  view.setPostProcessingEnabled(false);

  camera.setProjection(45, W / H, 0.1, 100);
  camera.lookAt([0, 2, 5], [0, 0, 0], [0, 1, 0]);
  camera.setExposure(16, 1 / 125, 100);

  const cube = filament.geometry.createCube(2.0);
  const matInst = engine.getDefaultMaterial().getDefaultInstance();

  const vb = engine.createVertexBuffer({
    vertexCount: cube.vertexCount,
    attributes: cube.attributes,
    data: cube.vertices,
  });
  const ib = engine.createIndexBuffer({
    indexCount: cube.indexCount,
    indexType: 'uint16',
    data: cube.indices,
  });

  const cubeEntity = engine.buildRenderable({
    vertexBuffer: vb,
    indexBuffer: ib,
    materialInstance: matInst,
    indexCount: cube.indexCount,
  });
  if (cubeEntity > 0) scene.addEntity(cubeEntity);

  const tm = engine.getTransformManager();
  const startTime = Date.now();
  let readbackInFlight = false;

  function frame() {
    if (win.isDestroyed() || engine.isDestroyed) return;

    const elapsed = (Date.now() - startTime) / 1000;
    if (cubeEntity > 0) tm.setRotation(cubeEntity, 0.3, elapsed, 0);

    if (!readbackInFlight && renderer.beginFrame(swapChain)) {
      renderer.render(view);
      readbackInFlight = true;
      renderer.readPixelsFromRenderTarget(surface, 0, 0, W, H, (pixels) => {
        readbackInFlight = false;
        if (win.isDestroyed()) return;
        win.webContents.send('frame', Buffer.from(pixels.buffer, pixels.byteOffset, pixels.byteLength));
      });
      renderer.endFrame();
    } else if (renderer.beginFrame(swapChain)) {
      renderer.endFrame();
    }

    loopTimer = setTimeout(frame, 16);
  }
  frame();
}
