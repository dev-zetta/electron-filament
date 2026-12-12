/**
 * Filament Multi-Object Scene with Materials
 *
 * Usage:
 *   electron-chromium/src/out/Testing/electron example-filament-scene.js
 */

const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const W = 1024;
const H = 768;
const PIXEL_BYTES = W * H * 4;

app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: W, height: H,
    title: 'Filament — Colored Scene',
    webPreferences: { contextIsolation: false, nodeIntegration: true },
  });

  const html = `<!DOCTYPE html><html><body style="margin:0;overflow:hidden;background:#000">
<canvas id="c" width="${W}" height="${H}" style="display:block"></canvas>
<div id="hud" style="position:fixed;top:6px;left:8px;color:#0f0;
     font:13px monospace;background:rgba(0,0,0,.7);padding:6px 10px;
     border-radius:4px;pointer-events:none;line-height:1.6;white-space:pre">init…</div>
<script>
const {ipcRenderer}=require('electron');
const c=document.getElementById('c'),ctx=c.getContext('2d'),hud=document.getElementById('hud');
const imgData=ctx.createImageData(${W},${H});
let n=0,t0=performance.now(),fps=0;
ipcRenderer.on('frame',(ev,buf)=>{
  imgData.data.set(new Uint8Array(buf.buffer,buf.byteOffset,buf.byteLength));
  ctx.putImageData(imgData,0,0);
  n++;const now=performance.now();
  if(now-t0>=1000){fps=n;n=0;t0=now;}
  hud.textContent='Filament Scene | '+fps+' fps | ${W}×${H}\\nColored cubes + ground · camera orbit';
});
</script></body></html>`;

  win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  win.webContents.once('did-finish-load', () => {
    try { run(win); } catch(e) { console.error('ERROR:', e); }
  });
  win.on('closed', () => app.quit());
});
app.on('window-all-closed', () => app.quit());

// ─── Math ───────────────────────────────────────────────────────────

function mat4TRS(tx,ty,tz, rx,ry,rz, sx,sy,sz) {
  const cx=Math.cos(rx), sx_=Math.sin(rx);
  const cy=Math.cos(ry), sy_=Math.sin(ry);
  const cz=Math.cos(rz), sz_=Math.sin(rz);
  const r00=cy*cz+sy_*sx_*sz_, r01=cx*sz_, r02=-sy_*cz+cy*sx_*sz_;
  const r10=cy*(-sz_)+sy_*sx_*cz, r11=cx*cz, r12=sy_*sz_+cy*sx_*cz;
  const r20=sy_*cx, r21=-sx_, r22=cy*cx;
  return [
    r00*sx,r01*sx,r02*sx,0,
    r10*sy,r11*sy,r12*sy,0,
    r20*sz,r21*sz,r22*sz,0,
    tx,ty,tz,1,
  ];
}

// ─── Geometry ───────────────────────────────────────────────────────

function makeCube(engine, mat, size) {
  const s = size/2;
  const v = new Float32Array([
    -s,-s,s, s,-s,s, s,s,s, -s,s,s,
    -s,-s,-s, -s,s,-s, s,s,-s, s,-s,-s,
  ]);
  const i = new Uint16Array([
    0,1,2,2,3,0, 1,7,6,6,2,1, 7,4,5,5,6,7,
    4,0,3,3,5,4, 3,2,6,6,5,3, 4,7,1,1,0,4,
  ]);
  const vb = engine.createVertexBuffer({
    vertexCount:8,
    attributes:[{name:'position',type:'float3',offset:0,stride:12}],
    data:v,
  });
  const ib = engine.createIndexBuffer({indexCount:36,indexType:'uint16',data:i});
  return engine.buildRenderable({
    vertexBuffer:vb, indexBuffer:ib, materialInstance:mat, indexCount:36,
  });
}

function makePlane(engine, mat, w, d) {
  const hw=w/2, hd=d/2;
  const v = new Float32Array([-hw,0,-hd, hw,0,-hd, hw,0,hd, -hw,0,hd]);
  const i = new Uint16Array([0,1,2, 2,3,0]);
  const vb = engine.createVertexBuffer({
    vertexCount:4,
    attributes:[{name:'position',type:'float3',offset:0,stride:12}],
    data:v,
  });
  const ib = engine.createIndexBuffer({indexCount:6,indexType:'uint16',data:i});
  return engine.buildRenderable({
    vertexBuffer:vb, indexBuffer:ib, materialInstance:mat, indexCount:6,
  });
}

// ─── Main ───────────────────────────────────────────────────────────

function run(win) {
  const filament = require('electron').filament;

  const engine    = filament.createEngine({ backend:'opengl', featureLevel:1 });
  const renderer  = engine.createRenderer();
  const scene     = engine.createScene();
  const view      = engine.createView();
  const camera    = engine.createCamera();
  const surface   = engine.createRenderSurface(W, H);
  const swapChain = surface.getSwapChain();

  // Clear to dark blue each frame
  renderer.setClearOptions(true, 0.05, 0.05, 0.12, 1.0);

  view.setRenderTarget(surface);
  view.setScene(scene);
  view.setCamera(camera);
  view.setViewport(0, 0, W, H);
  view.setPostProcessingEnabled(false);
  camera.setExposure(16, 1/125, 100);

  // Load compiled material
  const matPath = path.join(path.resolve(__dirname, '..'), 'materials', 'unlit_color.filamat');
  console.log('Loading material from:', matPath);
  const matData = fs.readFileSync(matPath);
  const material = engine.createMaterial(matData);
  console.log('Material loaded');

  // Create colored material instances
  const redMat = material.createInstance();
  redMat.setFloat4Parameter('color', [0.9, 0.2, 0.15, 1.0]);

  const greenMat = material.createInstance();
  greenMat.setFloat4Parameter('color', [0.2, 0.85, 0.3, 1.0]);

  const blueMat = material.createInstance();
  blueMat.setFloat4Parameter('color', [0.2, 0.4, 0.95, 1.0]);

  const grayMat = material.createInstance();
  grayMat.setFloat4Parameter('color', [0.35, 0.35, 0.4, 1.0]);

  // Create objects with different colors
  const cube1  = makeCube(engine, redMat, 1.2);
  const cube2  = makeCube(engine, greenMat, 0.9);
  const cube3  = makeCube(engine, blueMat, 0.6);
  const ground = makePlane(engine, grayMat, 14, 14);

  [cube1, cube2, cube3, ground].forEach(e => { if(e>0) scene.addEntity(e); });

  const tm = engine.getTransformManager();
  if (ground > 0) tm.setTransform(ground, mat4TRS(0,-1.5,0, 0,0,0, 1,1,1));

  console.log('Scene ready — 3 colored cubes + ground');

  const t0 = Date.now();
  let readbackInFlight = false;
  let timerId = null;

  app.on('before-quit', () => {
    if (timerId) clearTimeout(timerId);
    try { surface.destroy(); } catch {}
    if (!engine.isDestroyed) engine.destroy();
  });

  function frame() {
    if (win.isDestroyed() || engine.isDestroyed) return;
    const t = (Date.now() - t0) / 1000;

    if (cube1 > 0)
      tm.setTransform(cube1, mat4TRS(-2.5, Math.sin(t*2)*0.4, 0, 0, t*1.2, 0, 1,1,1));
    if (cube2 > 0)
      tm.setTransform(cube2, mat4TRS(0, Math.sin(t*2.5+1)*0.4, 0, t*0.8, t*1.5, 0, 1,1,1));
    if (cube3 > 0)
      tm.setTransform(cube3, mat4TRS(2.5, Math.sin(t*3+2)*0.4, 0, 0, 0, t*2.0, 1,1,1));

    const a = t * 0.4;
    const cd = 8;
    camera.setProjection(45, W/H, 0.1, 100);
    camera.lookAt(
      [Math.sin(a)*cd, 3, Math.cos(a)*cd],
      [0, 0, 0],
      [0, 1, 0]
    );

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

    timerId = setTimeout(frame, 16);
  }
  frame();
}
