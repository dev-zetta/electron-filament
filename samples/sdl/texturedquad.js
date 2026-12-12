/**
 * Port of Filament's texturedquad.cpp SDL sample
 *
 * Renders a textured quad that zooms in and out.
 * The original loads textures/Moss_01/Moss_01_Color.png via stb_image.
 * This port uses Electron's nativeImage to decode PNG, or falls back
 * to a procedural checkerboard if the texture file isn't found.
 *
 * Usage:
 *   electron-chromium/src/out/Testing/electron examples_sdl/texturedquad.js
 */

const { app, BrowserWindow, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');

const W = 800, H = 600;

app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: W, height: H, title: 'texturedquad — Filament SDL port',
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
  hud.textContent='texturedquad | '+fps+' fps';
});
</script></body></html>`;

  win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  win.webContents.on('did-finish-load', () => { try { run(win); } catch(e) { console.error(e); } });
  win.on('closed', () => app.quit());
});
app.on('window-all-closed', () => app.quit());

// ─── Texture helpers ────────────────────────────────────────────────

/** Generate a checkerboard RGBA texture */
function makeCheckerboard(size, tileSize) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const checker = ((Math.floor(x / tileSize) + Math.floor(y / tileSize)) % 2) === 0;
      if (checker) {
        data[i] = 200; data[i+1] = 60; data[i+2] = 60; data[i+3] = 255; // red
      } else {
        data[i] = 240; data[i+1] = 240; data[i+2] = 220; data[i+3] = 255; // cream
      }
    }
  }
  return { data, width: size, height: size };
}

/** Load a PNG/JPG file as RGBA pixels using Electron's nativeImage */
function loadImageFile(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const img = nativeImage.createFromPath(filePath);
  if (img.isEmpty()) return null;
  const size = img.getSize();
  const bitmap = img.toBitmap(); // BGRA format
  // Convert BGRA to RGBA
  const rgba = new Uint8Array(bitmap.length);
  for (let i = 0; i < bitmap.length; i += 4) {
    rgba[i]   = bitmap[i+2]; // R <- B
    rgba[i+1] = bitmap[i+1]; // G
    rgba[i+2] = bitmap[i];   // B <- R
    rgba[i+3] = bitmap[i+3]; // A
  }
  return { data: rgba, width: size.width, height: size.height };
}

// ─── Main ───────────────────────────────────────────────────────────

function run(win) {
  const filament = require('electron').filament;
  const engine    = filament.createEngine({ backend: 'opengl', featureLevel: 0 });
  const renderer  = engine.createRenderer();
  const scene     = engine.createScene();
  const view      = engine.createView();
  const camera    = engine.createCamera();
  const surface   = engine.createRenderSurface(W, H);
  const swapChain = surface.getSwapChain();

  // Skybox
  engine.setSkybox(0.1, 0.125, 0.25, 1.0);
  scene.setSkybox();
  renderer.setClearOptions(true, 0.1, 0.125, 0.25, 1.0);

  view.setRenderTarget(surface);
  view.setScene(scene);
  view.setCamera(camera);
  view.setViewport(0, 0, W, H);
  view.setPostProcessingEnabled(false);

  // Try to load the Filament sample texture, fall back to checkerboard
  const mossPath = path.resolve(__dirname, '..', '..', 'filament', 'assets', 'textures',
                                'Moss_01', 'Moss_01_Color.png');
  let texData = loadImageFile(mossPath);
  if (texData) {
    console.log('Loaded texture:', mossPath, texData.width + 'x' + texData.height);
  } else {
    console.log('Texture not found, using checkerboard');
    texData = makeCheckerboard(256, 32);
  }

  // Create Filament texture from pixel data
  const texture = engine.createTexture({
    width: texData.width,
    height: texData.height,
    levels: 1,
    format: 'RGBA8',
    sampler: '2d',
    data: texData.data,
  });
  console.log('Texture created:', texData.width + 'x' + texData.height);

  // Load bakedTexture material (unlit, samples a texture)
  const matPath = path.resolve(__dirname, '..', '..', 'materials', 'sdl', 'bakedTexture.filamat');
  const material = engine.createMaterial(fs.readFileSync(matPath));
  const matInstance = material.createInstance();
  matInstance.setTextureParameter('albedo', texture);
  console.log('Material created with texture');

  // Quad vertices: position (float2) + uv (float2) = 16 bytes per vertex
  // Same layout as C++ sample
  const buf = new ArrayBuffer(64); // 4 vertices × 16 bytes
  const fv = new Float32Array(buf);
  // Vertex 0: (-1,-1) uv(0,0)
  fv[0] = -1; fv[1] = -1; fv[2] = 0; fv[3] = 0;
  // Vertex 1: (1,-1) uv(1,0)
  fv[4] = 1; fv[5] = -1; fv[6] = 1; fv[7] = 0;
  // Vertex 2: (-1,1) uv(0,1)
  fv[8] = -1; fv[9] = 1; fv[10] = 0; fv[11] = 1;
  // Vertex 3: (1,1) uv(1,1)
  fv[12] = 1; fv[13] = 1; fv[14] = 1; fv[15] = 1;

  const indices = new Uint16Array([0, 1, 2, 3, 2, 1]);

  const vb = engine.createVertexBuffer({
    vertexCount: 4,
    attributes: [
      { name: 'position', type: 'float2', offset: 0, stride: 16 },
      { name: 'uv0', type: 'float2', offset: 8, stride: 16 },
    ],
    data: new Uint8Array(buf),
  });

  const ib = engine.createIndexBuffer({ indexCount: 6, indexType: 'uint16', data: indices });

  const entity = engine.buildRenderable({
    vertexBuffer: vb, indexBuffer: ib,
    materialInstance: matInstance,
    indexCount: 6,
  });
  if (entity > 0) scene.addEntity(entity);
  console.log('Quad entity:', entity);

  const t0 = Date.now();

  function frame() {
    if (win.isDestroyed() || engine.isDestroyed) return;
    const now = (Date.now() - t0) / 1000;

    // Zoom animation — same as C++ sample
    const zoom = 2.0 + 2.0 * Math.sin(now);
    const aspect = W / H;
    camera.setProjectionOrtho(-aspect * zoom, aspect * zoom, -zoom, zoom, -1, 1);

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
