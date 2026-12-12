/**
 * Port of Filament's hellotriangle.cpp SDL sample
 *
 * Renders a spinning colored triangle using the bakedColor material.
 * This is a faithful port — same geometry, same material, same animation.
 *
 * Usage:
 *   electron-chromium/src/out/Testing/electron examples_sdl/hellotriangle.js
 */

const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const W = 800, H = 600;

app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: W, height: H, title: 'hellotriangle — Filament SDL port',
    webPreferences: { contextIsolation: false, nodeIntegration: true },
  });

  const html = `<!DOCTYPE html><html><body style="margin:0;overflow:hidden;background:#000">
<canvas id="c" width="${W}" height="${H}" style="display:block"></canvas>
<div id="hud" style="position:fixed;bottom:8px;left:10px;color:#aaa;
     font:12px monospace;background:rgba(0,0,0,.6);padding:4px 8px;
     border-radius:3px;pointer-events:none">…</div>
<script>
const {ipcRenderer}=require('electron');
const c=document.getElementById('c'),ctx=c.getContext('2d'),hud=document.getElementById('hud');
const imgData=ctx.createImageData(${W},${H});
const flipped=new Uint8ClampedArray(${W*H*4});
let n=0,t0=performance.now(),fps=0;
ipcRenderer.on('frame',(ev,buf)=>{
  const src=new Uint8Array(buf),rb=${W}*4;
  for(let y=0;y<${H};y++){const s=y*rb,d=(${H}-1-y)*rb;flipped.set(src.subarray(s,s+rb),d);}
  imgData.data.set(flipped);ctx.putImageData(imgData,0,0);
  n++;const now=performance.now();if(now-t0>=1000){fps=n;n=0;t0=now;}
  hud.textContent='hellotriangle | '+fps+' fps';
});
</script></body></html>`;

  win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  win.webContents.on('did-finish-load', () => { try { run(win); } catch(e) { console.error(e); } });
  win.on('closed', () => app.quit());
});
app.on('window-all-closed', () => app.quit());

function mat4RotZ(angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return [c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1];
}

function run(win) {
  const filament = require('electron').filament;
  const engine    = filament.createEngine({ backend: 'opengl', featureLevel: 0 });
  const renderer  = engine.createRenderer();
  const scene     = engine.createScene();
  const view      = engine.createView();
  const camera    = engine.createCamera();
  const surface   = engine.createRenderSurface(W, H);
  const swapChain = surface.getSwapChain();

  // Skybox: dark blue, same as C++ sample
  engine.setSkybox(0.1, 0.125, 0.25, 1.0);
  scene.setSkybox();

  renderer.setClearOptions(true, 0.1, 0.125, 0.25, 1.0);

  view.setRenderTarget(surface);
  view.setScene(scene);
  view.setCamera(camera);
  view.setViewport(0, 0, W, H);
  view.setPostProcessingEnabled(false);

  // Triangle vertices: position (float2) + color (ubyte4 packed as uint32)
  // Same layout as C++ sample: 12 bytes per vertex
  // Vertex { float2 position; uint32_t color; }
  const cos120 = Math.cos(Math.PI * 2 / 3);
  const sin120 = Math.sin(Math.PI * 2 / 3);
  const cos240 = Math.cos(Math.PI * 4 / 3);
  const sin240 = Math.sin(Math.PI * 4 / 3);

  // Interleave position (float2) + color (ubyte4) = 12 bytes per vertex
  const buf = new ArrayBuffer(36); // 3 vertices × 12 bytes
  const fv = new Float32Array(buf);
  const uv = new Uint32Array(buf);

  // Vertex 0: (1, 0), red
  fv[0] = 1.0; fv[1] = 0.0; uv[2] = 0xffff0000;
  // Vertex 1: (cos120, sin120), green
  fv[3] = cos120; fv[4] = sin120; uv[5] = 0xff00ff00;
  // Vertex 2: (cos240, sin240), blue
  fv[6] = cos240; fv[7] = sin240; uv[8] = 0xff0000ff;

  const indices = new Uint16Array([0, 1, 2]);

  // Load bakedColor material (same as C++ sample)
  const matPath = path.resolve(__dirname, '..', '..', 'materials', 'sdl', 'bakedColor.filamat');
  const material = engine.createMaterial(fs.readFileSync(matPath));

  const vb = engine.createVertexBuffer({
    vertexCount: 3,
    attributes: [
      { name: 'position', type: 'float2', offset: 0, stride: 12 },
      { name: 'color', type: 'ubyte4', offset: 8, stride: 12, normalized: true },
    ],
    data: new Uint8Array(buf),
  });

  const ib = engine.createIndexBuffer({ indexCount: 3, indexType: 'uint16', data: indices });

  const entity = engine.buildRenderable({
    vertexBuffer: vb, indexBuffer: ib,
    materialInstance: material.getDefaultInstance(),
    indexCount: 3,
  });
  if (entity > 0) scene.addEntity(entity);

  const tm = engine.getTransformManager();
  const t0 = Date.now();

  function frame() {
    if (win.isDestroyed() || engine.isDestroyed) return;
    const now = (Date.now() - t0) / 1000;

    // Orthographic camera, same as C++ sample
    const aspect = W / H;
    const ZOOM = 1.5;
    camera.setProjectionOrtho(-aspect * ZOOM, aspect * ZOOM, -ZOOM, ZOOM, 0, 1);

    // Rotate around Z axis, same as C++ sample
    if (entity > 0) tm.setTransform(entity, mat4RotZ(now));

    if (renderer.beginFrame(swapChain)) {
      renderer.render(view);
      renderer.endFrame();
    }

    renderer.readPixelsFromRenderTarget(surface, 0, 0, W, H, (pixels, w, h) => {
      if (win.isDestroyed()) return;
      win.webContents.send('frame', Buffer.from(pixels.buffer));
    });

    setTimeout(frame, 16);
  }
  frame();
}
