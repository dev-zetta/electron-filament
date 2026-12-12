/**
 * Filament Triangle Example — Offscreen RenderTarget + binary IPC to Canvas
 *
 * Usage:
 *   ./electron-chromium/src/out/Testing/electron example-filament-triangle.js
 */

const { app, BrowserWindow } = require('electron');

const W = 640;
const H = 480;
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
    title: 'Filament Triangle',
    webPreferences: {
      contextIsolation: false,
      nodeIntegration: true,
    },
  });

  const html = `<!DOCTYPE html><html><body style="margin:0;background:#111">
<canvas id="c" width="${W}" height="${H}" style="display:block"></canvas>
<div id="hud" style="position:fixed;top:6px;left:8px;color:#0f0;
     font:12px monospace;background:rgba(0,0,0,.6);padding:4px 8px;
     border-radius:3px">waiting…</div>
<script>
const {ipcRenderer} = require('electron');
const c=document.getElementById('c'),ctx=c.getContext('2d'),hud=document.getElementById('hud');
const imgData=ctx.createImageData(${W},${H});
let n=0,t0=performance.now(),fps=0;
ipcRenderer.on('frame',(ev,buf)=>{
  const src=new Uint8Array(buf.buffer,buf.byteOffset,buf.byteLength);
  imgData.data.set(src);
  ctx.putImageData(imgData,0,0);
  n++;const now=performance.now();
  if(now-t0>=1000){fps=n;n=0;t0=now;}
  hud.textContent='Filament | '+fps+' fps | ${W}×${H}';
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

  view.setRenderTarget(surface);
  view.setScene(scene);
  view.setCamera(camera);
  view.setViewport(0, 0, W, H);
  view.setPostProcessingEnabled(false);

  camera.setProjection(45, W / H, 0.1, 100);
  camera.lookAt([0, 0, 3], [0, 0, 0], [0, 1, 0]);
  camera.setExposure(16, 1 / 125, 100);

  const matInst = engine.getDefaultMaterial().getDefaultInstance();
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

  const entity = engine.buildRenderable({
    vertexBuffer: vb,
    indexBuffer: ib,
    materialInstance: matInst,
    indexCount: 3,
  });
  if (entity > 0) scene.addEntity(entity);

  const swapChain = surface.getSwapChain();
  let readbackInFlight = false;

  function frame() {
    if (win.isDestroyed() || engine.isDestroyed) return;

    if (!readbackInFlight && renderer.beginFrame(swapChain)) {
      renderer.render(view);
      readbackInFlight = true;
      // Note: readPixelsFromRenderTarget must be called BETWEEN beginFrame and endFrame!
      renderer.readPixelsFromRenderTarget(surface, 0, 0, W, H, (pixels) => {
        readbackInFlight = false;
        if (win.isDestroyed()) return;
        win.webContents.send('frame', Buffer.from(pixels.buffer, pixels.byteOffset, pixels.byteLength));
      });
      renderer.endFrame();
    } else if (renderer.beginFrame(swapChain)) {
      // Pump command queue so pending readPixels callbacks fire
      renderer.endFrame();
    }

    loopTimer = setTimeout(frame, 16);
  }
  frame();
}
