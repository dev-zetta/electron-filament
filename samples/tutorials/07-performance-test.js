/**
 * Performance Test — 100 animated cubes rendered by Filament in Electron
 *
 * Stress test demonstrating:
 * - 100 individual renderable entities
 * - Per-object animation (rotation + bobbing)
 * - Orbiting camera
 * - FPS monitoring
 * - Compiled unlit material with per-instance colors
 *
 * Usage:
 *   electron-chromium/src/out/Testing/electron examples/07-performance-test.js
 */

const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const W = 1280;
const H = 720;
const PIXEL_BYTES = W * H * 4;
const OBJECT_COUNT = 100;
const GRID = Math.ceil(Math.sqrt(OBJECT_COUNT));
const SPACING = 2.5;

app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: W, height: H,
    title: 'Filament — Performance Test (' + OBJECT_COUNT + ' objects)',
    webPreferences: { contextIsolation: false, nodeIntegration: true },
  });

  const html = `<!DOCTYPE html><html><body style="margin:0;overflow:hidden;background:#0a0a0a">
<canvas id="c" width="${W}" height="${H}" style="display:block"></canvas>
<div id="hud" style="position:fixed;top:8px;left:10px;color:#0f0;
     font:14px 'Courier New',monospace;background:rgba(0,0,0,.85);padding:10px 14px;
     border:1px solid #0f0;border-radius:4px;pointer-events:none;white-space:pre;line-height:1.5">init…</div>
<script>
const {ipcRenderer}=require('electron');
const c=document.getElementById('c'),ctx=c.getContext('2d'),hud=document.getElementById('hud');
const imgData=ctx.createImageData(${W},${H});
const flipped=new Uint8ClampedArray(${PIXEL_BYTES});
let n=0,t0=performance.now(),fps=0,totalFrames=0;
ipcRenderer.on('frame',(ev,buf)=>{
  const src=new Uint8Array(buf), rb=${W}*4;
  for(let y=0;y<${H};y++){const s=y*rb,d=(${H}-1-y)*rb;flipped.set(src.subarray(s,s+rb),d);}
  imgData.data.set(flipped);
  ctx.putImageData(imgData,0,0);
  n++; totalFrames++;
  const now=performance.now();
  if(now-t0>=1000){fps=n;n=0;t0=now;}
  hud.textContent='⚡ PERFORMANCE TEST\\n'
    +'FPS:     '+fps+'\\n'
    +'Objects: ${OBJECT_COUNT}\\n'
    +'Frames:  '+totalFrames+'\\n'
    +'Size:    ${W}×${H}';
});
</script></body></html>`;

  win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  win.webContents.on('did-finish-load', () => {
    try { run(win); } catch(e) { console.error('ERROR:', e); }
  });
  win.on('closed', () => app.quit());
});
app.on('window-all-closed', () => app.quit());

// ─── Math ───────────────────────────────────────────────────────────

function mat4TRS(tx,ty,tz, rx,ry,rz, sx,sy,sz) {
  const cx=Math.cos(rx),sx_=Math.sin(rx),cy=Math.cos(ry),sy_=Math.sin(ry),cz=Math.cos(rz),sz_=Math.sin(rz);
  const r00=cy*cz+sy_*sx_*sz_,r01=cx*sz_,r02=-sy_*cz+cy*sx_*sz_;
  const r10=cy*(-sz_)+sy_*sx_*cz,r11=cx*cz,r12=sy_*sz_+cy*sx_*cz;
  const r20=sy_*cx,r21=-sx_,r22=cy*cx;
  return [r00*sx,r01*sx,r02*sx,0, r10*sy,r11*sy,r12*sy,0, r20*sz,r21*sz,r22*sz,0, tx,ty,tz,1];
}

// ─── Geometry ───────────────────────────────────────────────────────

function makeCube(engine, mat, size) {
  const s=size/2;
  const v=new Float32Array([-s,-s,s,s,-s,s,s,s,s,-s,s,s,-s,-s,-s,-s,s,-s,s,s,-s,s,-s,-s]);
  const i=new Uint16Array([0,1,2,2,3,0,1,7,6,6,2,1,7,4,5,5,6,7,4,0,3,3,5,4,3,2,6,6,5,3,4,7,1,1,0,4]);
  const vb=engine.createVertexBuffer({vertexCount:8,attributes:[{name:'position',type:'float3',offset:0,stride:12}],data:v});
  const ib=engine.createIndexBuffer({indexCount:36,indexType:'uint16',data:i});
  return engine.buildRenderable({vertexBuffer:vb,indexBuffer:ib,materialInstance:mat,indexCount:36});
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

  renderer.setClearOptions(true, 0.04, 0.04, 0.04, 1.0);

  view.setRenderTarget(surface);
  view.setScene(scene);
  view.setCamera(camera);
  view.setViewport(0, 0, W, H);
  view.setPostProcessingEnabled(false);
  camera.setExposure(16, 1/125, 100);

  // Load compiled material
  const matPath = path.resolve(__dirname, '..', '..', 'materials', 'unlit_color.filamat');
  const matData = fs.readFileSync(matPath);
  const material = engine.createMaterial(matData);

  // Create objects in a grid with random-ish colors
  const entities = [];
  const tm = engine.getTransformManager();
  let count = 0;

  for (let gx = 0; gx < GRID && count < OBJECT_COUNT; gx++) {
    for (let gz = 0; gz < GRID && count < OBJECT_COUNT; gz++) {
      // Color based on grid position
      const r = 0.3 + 0.7 * (gx / GRID);
      const g = 0.3 + 0.7 * (gz / GRID);
      const b = 0.3 + 0.7 * ((gx + gz) / (GRID * 2));

      const inst = material.createInstance();
      inst.setFloat4Parameter('color', [r, g, b, 1.0]);

      const entity = makeCube(engine, inst, 0.8);
      if (entity > 0) {
        scene.addEntity(entity);
        const px = (gx - GRID/2) * SPACING;
        const pz = (gz - GRID/2) * SPACING;
        entities.push({ id: entity, gx, gz, px, pz });
      }
      count++;
    }
  }

  console.log('Created', entities.length, 'cubes');

  const t0 = Date.now();

  function frame() {
    if (win.isDestroyed() || engine.isDestroyed) return;
    const t = (Date.now() - t0) / 1000;

    // Animate all cubes
    for (const e of entities) {
      const phase = e.gx * 0.3 + e.gz * 0.5;
      const py = Math.sin(t * 2 + phase) * 0.5;
      const ry = t * (0.5 + e.gx * 0.1);
      const rx = t * (0.3 + e.gz * 0.05);
      tm.setTransform(e.id, mat4TRS(e.px, py, e.pz, rx, ry, 0, 1, 1, 1));
    }

    // Orbit camera
    const a = t * 0.25;
    const cd = GRID * SPACING * 0.8;
    camera.setProjection(45, W/H, 0.1, 200);
    camera.lookAt(
      [Math.sin(a)*cd, cd*0.5, Math.cos(a)*cd],
      [0, 0, 0],
      [0, 1, 0]
    );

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
