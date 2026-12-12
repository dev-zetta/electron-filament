/**
 * Filament PBR Material Showcase with IBL and Skybox
 *
 * Grid of spheres with varying metallic/roughness, lit by sun + IBL.
 * Demonstrates physically-based rendering with environment lighting.
 *
 * Usage:
 *   electron-chromium/src/out/Testing/electron example-filament-pbr.js
 */

const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');

const W = 1280;
const H = 720;
const PIXEL_BYTES = W * H * 4;

const COLS = 7;
const ROWS = 5;
const SPHERE_RADIUS = 0.45;
const SPACING = 1.2;

app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: W, height: H,
    title: 'Filament — PBR + IBL',
    webPreferences: { contextIsolation: false, nodeIntegration: true },
  });

  const html = `<!DOCTYPE html><html><body style="margin:0;overflow:hidden;background:#111">
<canvas id="c" width="${W}" height="${H}" style="display:block"></canvas>
<div id="hud" style="position:fixed;top:8px;left:10px;color:#ddd;
     font:13px monospace;background:rgba(0,0,0,.8);padding:8px 12px;
     border-radius:4px;pointer-events:none;white-space:pre;line-height:1.5">init…</div>
<script>
const {ipcRenderer}=require('electron');
const c=document.getElementById('c'),ctx=c.getContext('2d'),hud=document.getElementById('hud');
const imgData=ctx.createImageData(${W},${H});
let n=0,t0=performance.now(),fps=0;
ipcRenderer.on('frame',(ev,buf)=>{
  imgData.data.set(new Uint8Array(buf.buffer,buf.byteOffset,buf.byteLength));
  ctx.putImageData(imgData,0,0);
  ipcRenderer.send('frame-ack');
  n++;const now=performance.now();
  if(now-t0>=1000){fps=n;n=0;t0=now;}
  hud.textContent='PBR + IBL | '+fps+' fps | ${W}×${H}\\n'
    +'${COLS}×${ROWS} spheres · sun + environment light\\n'
    +'← metallic 0→1 →  ↑ roughness 0→1 ↓\\n'
    +'Post-processing: tone mapping + FXAA';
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
  const cx=Math.cos(rx),sx_=Math.sin(rx),cy=Math.cos(ry),sy_=Math.sin(ry),cz=Math.cos(rz),sz_=Math.sin(rz);
  const r00=cy*cz+sy_*sx_*sz_,r01=cx*sz_,r02=-sy_*cz+cy*sx_*sz_;
  const r10=cy*(-sz_)+sy_*sx_*cz,r11=cx*cz,r12=sy_*sz_+cy*sx_*cz;
  const r20=sy_*cx,r21=-sx_,r22=cy*cx;
  return [r00*sx,r01*sx,r02*sx,0, r10*sy,r11*sy,r12*sy,0, r20*sz,r21*sz,r22*sz,0, tx,ty,tz,1];
}

// ─── Sphere with tangents ───────────────────────────────────────────

function makeSphere(engine, mat, radius, slices, stacks) {
  const positions = [], tangents = [], idxs = [];

  for (let stack = 0; stack <= stacks; stack++) {
    const phi = (stack / stacks) * Math.PI;
    const sp = Math.sin(phi), cp = Math.cos(phi);
    for (let slice = 0; slice <= slices; slice++) {
      const theta = (slice / slices) * Math.PI * 2;
      const st = Math.sin(theta), ct = Math.cos(theta);
      const nx = ct * sp, ny = cp, nz = st * sp;
      positions.push(radius * nx, radius * ny, radius * nz);

      const tx = -st, ty = 0, tz = ct;
      const bx = ny*tz - nz*ty, by = nz*tx - nx*tz, bz = nx*ty - ny*tx;
      const trace = tx + by + nz;
      let qx, qy, qz, qw;
      if (trace > 0) {
        const s = 0.5 / Math.sqrt(trace + 1.0);
        qw = 0.25 / s; qx = (bz - ny) * s; qy = (nx - tz) * s; qz = (ty - bx) * s;
      } else if (tx > by && tx > nz) {
        const s = 2.0 * Math.sqrt(1.0 + tx - by - nz);
        qw = (bz - ny) / s; qx = 0.25 * s; qy = (ty + bx) / s; qz = (nx + tz) / s;
      } else if (by > nz) {
        const s = 2.0 * Math.sqrt(1.0 + by - tx - nz);
        qw = (nx - tz) / s; qx = (ty + bx) / s; qy = 0.25 * s; qz = (bz + ny) / s;
      } else {
        const s = 2.0 * Math.sqrt(1.0 + nz - tx - by);
        qw = (ty - bx) / s; qx = (nx + tz) / s; qy = (bz + ny) / s; qz = 0.25 * s;
      }
      const len = Math.sqrt(qx*qx + qy*qy + qz*qz + qw*qw);
      tangents.push(qx/len, qy/len, qz/len, qw/len);
    }
  }

  for (let stack = 0; stack < stacks; stack++) {
    for (let slice = 0; slice < slices; slice++) {
      const a = stack * (slices + 1) + slice, b = a + slices + 1;
      idxs.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  const vertCount = positions.length / 3;
  const stride = 28;
  const buf = new ArrayBuffer(vertCount * stride);
  const fv = new Float32Array(buf);
  for (let i = 0; i < vertCount; i++) {
    const off = i * 7;
    fv[off] = positions[i*3]; fv[off+1] = positions[i*3+1]; fv[off+2] = positions[i*3+2];
    fv[off+3] = tangents[i*4]; fv[off+4] = tangents[i*4+1]; fv[off+5] = tangents[i*4+2]; fv[off+6] = tangents[i*4+3];
  }

  const vb = engine.createVertexBuffer({
    vertexCount: vertCount,
    attributes: [
      { name: 'position', type: 'float3', offset: 0, stride: stride },
      { name: 'tangents', type: 'float4', offset: 12, stride: stride },
    ],
    data: new Float32Array(buf),
  });
  const ib = engine.createIndexBuffer({ indexCount: idxs.length, indexType: 'uint16', data: new Uint16Array(idxs) });
  return engine.buildRenderable({ vertexBuffer: vb, indexBuffer: ib, materialInstance: mat, indexCount: idxs.length });
}

// ─── Main ───────────────────────────────────────────────────────────

function run(win) {
  const filament = require('electron').filament;

  const engine    = filament.createEngine({ backend: 'opengl', featureLevel: 1 });
  const renderer  = engine.createRenderer();
  const scene     = engine.createScene();
  const view      = engine.createView();
  const camera    = engine.createCamera();
  const surface   = engine.createRenderSurface(W, H);
  const swapChain = surface.getSwapChain();

  renderer.setClearOptions(true, 0.0, 0.0, 0.0, 1.0);

  view.setRenderTarget(surface);
  view.setScene(scene);
  view.setCamera(camera);
  view.setViewport(0, 0, W, H);
  view.setPostProcessingEnabled(true);  // tone mapping + FXAA
  camera.setExposure(16, 1 / 125, 100);

  // Load PBR material
  const matPath = path.join(path.resolve(__dirname, '..'), 'materials', 'lit_opaque.filamat');
  const material = engine.createMaterial(fs.readFileSync(matPath));
  console.log('PBR material loaded');

  // Sun light
  const sun = engine.createLight({
    type: 'sun',
    color: [0.98, 0.92, 0.89],
    intensity: 110000,
    direction: [0.6, -1.0, -0.8],
    sunAngularRadius: 1.9,
  });
  if (sun > 0) scene.addEntity(sun);

  // IBL: approximate outdoor environment with spherical harmonics
  // These are pre-computed SH coefficients for a typical outdoor HDR environment
  const sh = new Float32Array([
    // Band 0 (ambient)
     0.65,  0.67,  0.72,
    // Band 1
     0.25,  0.25,  0.30,
    -0.10, -0.10, -0.05,
     0.40,  0.42,  0.50,
    // Band 2
     0.05,  0.05,  0.05,
    -0.08, -0.08, -0.04,
     0.15,  0.15,  0.18,
    -0.02, -0.02, -0.01,
     0.10,  0.10,  0.12,
  ]);
  engine.setIndirectLight(Array.from(sh), 30000);
  scene.setIndirectLight();  // apply to scene
  console.log('IBL set');

  // Skybox (dark gradient)
  engine.setSkybox(0.05, 0.05, 0.1, 1.0);
  scene.setSkybox();
  console.log('Skybox set');

  // Create sphere grid
  const tm = engine.getTransformManager();
  const entities = [];

  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const metallic  = col / (COLS - 1);
      const roughness = Math.max(0.045, row / (ROWS - 1));

      const inst = material.createInstance();
      inst.setFloat3Parameter('baseColor', [0.95, 0.93, 0.88]); // warm white
      inst.setFloatParameter('metallic', metallic);
      inst.setFloatParameter('roughness', roughness);

      const px = (col - (COLS - 1) / 2) * SPACING;
      const py = ((ROWS - 1) / 2 - row) * SPACING;

      const entity = makeSphere(engine, inst, SPHERE_RADIUS, 32, 16);
      if (entity > 0) {
        scene.addEntity(entity);
        tm.setTransform(entity, mat4TRS(px, py, 0, 0, 0, 0, 1, 1, 1));
        entities.push(entity);
      }
    }
  }
  console.log('Created', entities.length, 'PBR spheres');

  const t0 = Date.now();
  const RING_SIZE = 4;
  const ringBuffers = Array.from({ length: RING_SIZE }, () => new Uint8Array(PIXEL_BYTES));
  const slotBusy = new Uint8Array(RING_SIZE);
  let ringHead = 0;
  let readbacksInFlight = 0;
  let ipcInFlight = 0;
  let timerId = null;

  ipcMain.on('frame-ack', () => {
    if (ipcInFlight > 0) ipcInFlight--;
  });

  app.on('before-quit', () => {
    if (timerId) clearTimeout(timerId);
    try { surface.destroy(); } catch {}
    if (!engine.isDestroyed) engine.destroy();
  });

  function acquireRingSlot() {
    for (let i = 0; i < RING_SIZE; i++) {
      const idx = (ringHead + i) % RING_SIZE;
      if (!slotBusy[idx]) {
        slotBusy[idx] = 1;
        ringHead = (idx + 1) % RING_SIZE;
        return idx;
      }
    }
    return -1;
  }

  function frame() {
    if (win.isDestroyed() || engine.isDestroyed) return;
    const t = (Date.now() - t0) / 1000;

    const a = t * 0.15;
    const cd = 6;
    camera.setProjection(35, W / H, 0.1, 100);
    camera.lookAt(
      [Math.sin(a) * cd, 1.5, Math.cos(a) * cd],
      [0, 0, 0],
      [0, 1, 0]
    );

    if (renderer.beginFrame(swapChain)) {
      renderer.render(view);
      if (readbacksInFlight < 3 && ipcInFlight < 2) {
        const slot = acquireRingSlot();
        if (slot !== -1) {
          const targetBuf = ringBuffers[slot];
          readbacksInFlight++;
          renderer.readPixelsFromRenderTarget(surface, 0, 0, W, H, (pixels) => {
            readbacksInFlight--;
            slotBusy[slot] = 0;
            if (win.isDestroyed() || ipcInFlight >= 2) return;
            ipcInFlight++;
            win.webContents.send('frame', Buffer.from(pixels.buffer, pixels.byteOffset, pixels.byteLength));
          }, targetBuf);
        }
      }
      renderer.endFrame();
    }

    timerId = setTimeout(frame, 8);
  }
  frame();
}
