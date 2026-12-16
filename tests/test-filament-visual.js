#!/usr/bin/env node
/**
 * Filament + Electron Visual Rendering & Pixel Validation Suite
 *
 * Renders 5 distinct 3D GPU pipelines, validates framebuffer pixels and
 * live BrowserWindow <canvas> IPC display, and exports PNG screenshots:
 *   1. Per-vertex RGB-interpolated unlit triangle (bakedColor.filamat)
 *   2. Multi-object 3D colored scene + animation frame delta (unlit_color.filamat)
 *   3. 7x5 Physically-Based Rendering (PBR) sphere grid + Sun + IBL + FXAA (lit_opaque.filamat)
 *   4. Procedural RGBA texture upload & UV sampling (bakedTexture.filamat)
 *   5. Runtime MaterialSourceBuilder -> matc v81 compile -> GPU render
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { app, BrowserWindow, ipcMain, filament } = require('electron');

const ROOT_DIR = path.resolve(__dirname, '..');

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

// Parse optional --screenshot-dir=<dir>
let screenshotDir = null;
for (const arg of process.argv.slice(1)) {
  if (arg.startsWith('--screenshot-dir=')) {
    screenshotDir = arg.slice('--screenshot-dir='.length);
  }
}
const keepScreenshots = Boolean(screenshotDir);
if (!screenshotDir) {
  screenshotDir = fs.mkdtempSync(path.join(os.tmpdir(), 'filament-visual-'));
} else {
  fs.mkdirSync(screenshotDir, { recursive: true });
}

// ─── Minimal Zero-Dependency PNG Encoder (Top-down RGBA -> PNG) ───

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([lenBuf, body, crcBuf]);
}

function encodeRgbaToPng(pixels, width, height) {
  const rowBytes = width * 4;
  const raw = Buffer.alloc((rowBytes + 1) * height);
  for (let y = 0; y < height; y++) {
    const srcOff = y * rowBytes;
    const dstOff = y * (rowBytes + 1);
    raw[dstOff] = 0; // filter type 0 (None)
    Buffer.from(pixels.buffer, pixels.byteOffset + srcOff, rowBytes).copy(
      raw,
      dstOff + 1,
    );
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// Sample pixel in top-down screen coordinates (sx in [0,W), sy in [0,H), (0,0)=top-left)
// Note: Filament's OpenGL backend renders offscreen RenderTarget textures in top-down row order.
function sampleScreenPixel(pixels, width, height, sx, sy) {
  const cx = Math.max(0, Math.min(width - 1, Math.round(sx)));
  const cy = Math.max(0, Math.min(height - 1, Math.round(sy)));
  const idx = (cy * width + cx) * 4;
  return [pixels[idx], pixels[idx + 1], pixels[idx + 2], pixels[idx + 3]];
}

// Pump frames until readPixelsFromRenderTarget callback fires
function renderAndReadPixels(engine, renderer, surface, swapChain, view, w, h) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let pumpTimer = null;
    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        if (pumpTimer) clearInterval(pumpTimer);
        reject(new Error('Timed out waiting for GPU readPixels callback'));
      }
    }, 5000);

    // Warm-up frame so async shader/buffer uploads settle
    for (let i = 0; i < 2; i++) {
      if (renderer.beginFrame(swapChain)) {
        renderer.render(view);
        renderer.endFrame();
      }
      engine.flushAndWait();
    }

    let issued = false;
    const tryIssueOrPump = () => {
      if (settled) return;
      if (!issued) {
        if (renderer.beginFrame(swapChain)) {
          issued = true;
          renderer.render(view);
          renderer.readPixelsFromRenderTarget(surface, 0, 0, w, h, (pixels) => {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            if (pumpTimer) clearInterval(pumpTimer);
            resolve(new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength).slice());
          });
          renderer.endFrame();
          engine.flushAndWait();
        }
      } else {
        if (renderer.beginFrame(swapChain)) {
          renderer.endFrame();
        }
        engine.flushAndWait();
      }
    };

    tryIssueOrPump();
    if (!settled) {
      pumpTimer = setInterval(tryIssueOrPump, 15);
    }
  });
}

function mat4TRS(tx, ty, tz, rx, ry, rz, sx, sy, sz) {
  const cx = Math.cos(rx), sx_ = Math.sin(rx);
  const cy = Math.cos(ry), sy_ = Math.sin(ry);
  const cz = Math.cos(rz), sz_ = Math.sin(rz);
  const r00 = cy * cz + sy_ * sx_ * sz_, r01 = cx * sz_, r02 = -sy_ * cz + cy * sx_ * sz_;
  const r10 = cy * -sz_ + sy_ * sx_ * cz, r11 = cx * cz, r12 = sy_ * sz_ + cy * sx_ * cz;
  const r20 = sy_ * cx, r21 = -sx_, r22 = cy * cx;
  return new Float32Array([
    r00 * sx, r01 * sx, r02 * sx, 0,
    r10 * sy, r11 * sy, r12 * sy, 0,
    r20 * sz, r21 * sz, r22 * sz, 0,
    tx, ty, tz, 1,
  ]);
}

function makeSphere(engine, matInst, radius, slices, stacks) {
  const positions = [];
  const tangents = [];
  const idxs = [];

  for (let stack = 0; stack <= stacks; stack++) {
    const phi = (stack / stacks) * Math.PI;
    const sp = Math.sin(phi), cp = Math.cos(phi);
    for (let slice = 0; slice <= slices; slice++) {
      const theta = (slice / slices) * Math.PI * 2;
      const st = Math.sin(theta), ct = Math.cos(theta);
      const nx = ct * sp, ny = cp, nz = st * sp;
      positions.push(radius * nx, radius * ny, radius * nz);

      const tx = -st, ty = 0, tz = ct;
      const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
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
      const len = Math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw) || 1;
      tangents.push(qx / len, qy / len, qz / len, qw / len);
    }
  }

  for (let stack = 0; stack < stacks; stack++) {
    for (let slice = 0; slice < slices; slice++) {
      const a = stack * (slices + 1) + slice;
      const b = a + slices + 1;
      idxs.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  const vertCount = positions.length / 3;
  const fv = new Float32Array(vertCount * 7);
  for (let i = 0; i < vertCount; i++) {
    const off = i * 7;
    fv[off] = positions[i * 3];
    fv[off + 1] = positions[i * 3 + 1];
    fv[off + 2] = positions[i * 3 + 2];
    fv[off + 3] = tangents[i * 4];
    fv[off + 4] = tangents[i * 4 + 1];
    fv[off + 5] = tangents[i * 4 + 2];
    fv[off + 6] = tangents[i * 4 + 3];
  }

  const vb = engine.createVertexBuffer({
    vertexCount: vertCount,
    attributes: [
      { name: 'position', type: 'float3', offset: 0, stride: 28 },
      { name: 'tangents', type: 'float4', offset: 12, stride: 28 },
    ],
    data: fv,
  });
  const ib = engine.createIndexBuffer({
    indexCount: idxs.length,
    indexType: 'uint16',
    data: new Uint16Array(idxs),
  });
  return engine.buildRenderable({
    vertexBuffer: vb,
    indexBuffer: ib,
    materialInstance: matInst,
    indexCount: idxs.length,
  });
}

function makeCube(engine, matInst, size) {
  const s = size / 2;
  const v = new Float32Array([
    -s, -s,  s,   s, -s,  s,   s,  s,  s,  -s,  s,  s,
    -s, -s, -s,  -s,  s, -s,   s,  s, -s,   s, -s, -s,
  ]);
  const i = new Uint16Array([
    0, 1, 2, 2, 3, 0,  1, 7, 6, 6, 2, 1,  7, 4, 5, 5, 6, 7,
    4, 0, 3, 3, 5, 4,  3, 2, 6, 6, 5, 3,  4, 7, 1, 1, 0, 4,
  ]);
  const vb = engine.createVertexBuffer({
    vertexCount: 8,
    attributes: [{ name: 'position', type: 'float3', offset: 0, stride: 12 }],
    data: v,
  });
  const ib = engine.createIndexBuffer({ indexCount: 36, indexType: 'uint16', data: i });
  return engine.buildRenderable({
    vertexBuffer: vb,
    indexBuffer: ib,
    materialInstance: matInst,
    indexCount: 36,
  });
}

function assert(cond, msg) {
  if (!cond) {
    throw new Error(msg);
  }
}

async function createPreviewWindow(width, height) {
  const win = new BrowserWindow({
    width,
    height,
    show: true,
    title: 'Filament Visual Test Runner',
    webPreferences: {
      contextIsolation: false,
      nodeIntegration: true,
      backgroundThrottling: false,
    },
  });

  const html = `<!DOCTYPE html><html><body style="margin:0;overflow:hidden;background:#0c1021">
<canvas id="c" width="${width}" height="${height}" style="display:block"></canvas>
<div id="hud" style="position:fixed;top:10px;left:12px;color:#7df9ff;
  font:bold 13px monospace;background:rgba(8,12,24,0.82);padding:8px 12px;
  border:1px solid rgba(125,249,255,0.35);border-radius:6px;white-space:pre">Initializing…</div>
<script>
const { ipcRenderer } = require('electron');
const c = document.getElementById('c');
const ctx = c.getContext('2d', { willReadFrequently: true });
const hud = document.getElementById('hud');
ipcRenderer.on('display-frame', (ev, payload) => {
  const { width, height, label, rgba } = payload;
  if (c.width !== width || c.height !== height) {
    c.width = width;
    c.height = height;
  }
  const src = new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.byteLength);
  const imgData = ctx.createImageData(width, height);
  imgData.data.set(src);
  ctx.putImageData(imgData, 0, 0);
  hud.textContent = label;
  const cx = Math.floor(width / 2), cy = Math.floor(height / 2);
  const center = Array.from(ctx.getImageData(cx, cy, 1, 1).data);
  requestAnimationFrame(() => {
    ipcRenderer.send('frame-displayed', { center, width, height });
  });
});
</script></body></html>`;

  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  return win;
}

function sendFrameToWindow(win, width, height, label, pixels) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ipcMain.removeAllListeners('frame-displayed');
      reject(new Error('Timed out waiting for BrowserWindow <canvas> IPC acknowledgement'));
    }, 5000);
    ipcMain.once('frame-displayed', (_ev, ack) => {
      clearTimeout(timer);
      resolve(ack);
    });
    win.webContents.send('display-frame', {
      width,
      height,
      label,
      rgba: Buffer.from(pixels.buffer, pixels.byteOffset, pixels.byteLength),
    });
  });
}

app.whenReady().then(async () => {
  console.log('=== Filament + Electron Visual Validation Suite ===');
  console.log(`Runtime: Electron ${process.versions.electron} | Chromium ${process.versions.chrome} | Node ${process.versions.node}`);
  console.log(`Screenshots output directory: ${screenshotDir}\n`);

  let passed = 0;
  let failed = 0;
  let previewWin = null;

  async function runVisualTest(name, fn) {
    let engine = null;
    let surface = null;
    try {
      process.stdout.write(`Visual Test: ${name}...\n`);
      await fn((eng, surf) => {
        engine = eng;
        surface = surf;
      });
      console.log(`✓ PASSED: ${name}\n`);
      passed++;
    } catch (err) {
      console.error(`✗ FAILED: ${name} -> ${err.message}`);
      console.error(err.stack);
      failed++;
    } finally {
      if (surface) {
        try { surface.destroy(); } catch {}
      }
      if (engine && !engine.isDestroyed) {
        try { engine.destroy(); } catch {}
      }
    }
  }

  try {
    previewWin = await createPreviewWindow(800, 600);

    // ── Visual Test 1: RGB Vertex-Colored Triangle ──────────────────────
    await runVisualTest('1. RGB Vertex-Colored Unlit Triangle (800x600)', async (track) => {
      const W = 800, H = 600;
      const engine = filament.createEngine({ backend: 'opengl', featureLevel: 1 });
      const surface = engine.createRenderSurface(W, H);
      track(engine, surface);

      const renderer = engine.createRenderer();
      const scene = engine.createScene();
      const view = engine.createView();
      const camera = engine.createCamera();
      renderer.setClearOptions(true, 0.047, 0.063, 0.129, 1.0); // #0c1021

      view.setRenderTarget(surface);
      view.setScene(scene);
      view.setCamera(camera);
      view.setViewport(0, 0, W, H);
      view.setPostProcessingEnabled(false);

      camera.setProjection(45, W / H, 0.1, 100);
      camera.lookAt([0, 0, 2.6], [0, 0, 0], [0, 1, 0]);

      const matBuf = fs.readFileSync(
        path.join(ROOT_DIR, 'materials', 'sdl', 'bakedColor.filamat'),
      );
      const material = engine.createMaterial(matBuf);
      const matInst = material.createInstance();

      // Interleaved position (float3 = 12B) + RGBA color (ubyte4 normalized = 4B) = 16B stride
      const vbuf = new ArrayBuffer(3 * 16);
      const f32 = new Float32Array(vbuf);
      const u32 = new Uint32Array(vbuf);
      // Top vertex: Red
      f32[0] = 0.0; f32[1] = 0.85; f32[2] = 0.0; u32[3] = 0xff2820ff; // ABGR little-endian -> R=255,G=32,B=40,A=255
      // Bottom-left vertex: Green
      f32[4] = -0.95; f32[5] = -0.7; f32[6] = 0.0; u32[7] = 0xff38ef20; // R=32,G=239,B=56,A=255
      // Bottom-right vertex: Blue
      f32[8] = 0.95; f32[9] = -0.7; f32[10] = 0.0; u32[11] = 0xfff85020; // R=32,G=80,B=248,A=255

      const vb = engine.createVertexBuffer({
        vertexCount: 3,
        attributes: [
          { name: 'position', type: 'float3', offset: 0, stride: 16 },
          { name: 'color', type: 'ubyte4', offset: 12, stride: 16, normalized: true },
        ],
        data: new Uint8Array(vbuf),
      });
      const ib = engine.createIndexBuffer({
        indexCount: 3,
        indexType: 'uint16',
        data: new Uint16Array([0, 1, 2]),
      });
      const tri = engine.buildRenderable({
        vertexBuffer: vb,
        indexBuffer: ib,
        materialInstance: matInst,
        indexCount: 3,
      });
      scene.addEntity(tri);

      const pixels = await renderAndReadPixels(
        engine, renderer, surface, surface.getSwapChain(), view, W, H,
      );

      // Display in BrowserWindow and verify <canvas> IPC pixel match
      const ack = await sendFrameToWindow(
        previewWin,
        W,
        H,
        'Visual Test 1/5 — RGB Vertex-Colored Triangle (Filament v1.81.2 · OpenGL 4.6)',
        pixels,
      );

      const corner = sampleScreenPixel(pixels, W, H, 15, 15);
      const topVert = sampleScreenPixel(pixels, W, H, 400, 145);
      const blVert = sampleScreenPixel(pixels, W, H, 225, 455);
      const brVert = sampleScreenPixel(pixels, W, H, 575, 455);
      const center = sampleScreenPixel(pixels, W, H, 400, 340);

      let nonBg = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (
          Math.abs(pixels[i] - corner[0]) > 15 ||
          Math.abs(pixels[i + 1] - corner[1]) > 15 ||
          Math.abs(pixels[i + 2] - corner[2]) > 15
        ) {
          nonBg++;
        }
      }
      const coverage = nonBg / (W * H);

      console.log(`  Corner BG=${JSON.stringify(corner)} Top=${JSON.stringify(topVert)} BL=${JSON.stringify(blVert)} BR=${JSON.stringify(brVert)} Center=${JSON.stringify(center)} Coverage=${(coverage * 100).toFixed(1)}%`);
      console.log(`  BrowserWindow <canvas> center pixel ack=${JSON.stringify(ack.center)}`);

      assert(corner[0] < 30 && corner[1] < 35 && corner[2] > 20 && corner[2] < 55, 'Expected dark navy background at corner');
      assert(coverage > 0.12 && coverage < 0.48, `Unexpected triangle coverage: ${coverage}`);
      assert(topVert[0] > 170 && topVert[0] > topVert[1] + 80 && topVert[0] > topVert[2] + 80, `Expected red-dominant top vertex, got ${topVert}`);
      assert(blVert[1] > 150 && blVert[1] > blVert[0] + 70, `Expected green-dominant bottom-left vertex, got ${blVert}`);
      assert(brVert[2] > 150 && brVert[2] > brVert[0] + 70, `Expected blue-dominant bottom-right vertex, got ${brVert}`);
      assert(center[0] > 50 && center[1] > 50 && center[2] > 50, `Expected RGB-blended interior pixel, got ${center}`);
      assert(ack.center[0] > 40 && ack.center[1] > 40 && ack.center[2] > 40, 'BrowserWindow <canvas> did not render non-background triangle center');

      const outPng = path.join(screenshotDir, 'visual_1_rgb_triangle.png');
      fs.writeFileSync(outPng, encodeRgbaToPng(pixels, W, H));
      console.log(`  Saved PNG: ${outPng}`);
    });

    // ── Visual Test 2: Multi-Object Colored 3D Scene + Animation Delta ──
    await runVisualTest('2. Multi-Object Colored 3D Scene + Transform Animation (800x600)', async (track) => {
      const W = 800, H = 600;
      const engine = filament.createEngine({ backend: 'opengl', featureLevel: 1 });
      const surface = engine.createRenderSurface(W, H);
      track(engine, surface);

      const renderer = engine.createRenderer();
      const scene = engine.createScene();
      const view = engine.createView();
      const camera = engine.createCamera();
      renderer.setClearOptions(true, 0.05, 0.06, 0.12, 1.0);

      view.setRenderTarget(surface);
      view.setScene(scene);
      view.setCamera(camera);
      view.setViewport(0, 0, W, H);
      view.setPostProcessingEnabled(false);
      camera.setProjection(45, W / H, 0.1, 100);

      const material = engine.createMaterial(
        fs.readFileSync(path.join(ROOT_DIR, 'materials', 'unlit_color.filamat')),
      );
      const redMat = material.createInstance();
      redMat.setFloat4Parameter('color', [0.92, 0.22, 0.18, 1.0]);
      const greenMat = material.createInstance();
      greenMat.setFloat4Parameter('color', [0.18, 0.86, 0.34, 1.0]);
      const blueMat = material.createInstance();
      blueMat.setFloat4Parameter('color', [0.22, 0.48, 0.96, 1.0]);
      const floorMat = material.createInstance();
      floorMat.setFloat4Parameter('color', [0.24, 0.27, 0.34, 1.0]);

      const cRed = makeCube(engine, redMat, 1.35);
      const cGreen = makeCube(engine, greenMat, 1.25);
      const cBlue = makeCube(engine, blueMat, 1.15);
      const floor = makeCube(engine, floorMat, 1.0);
      [cRed, cGreen, cBlue, floor].forEach((e) => scene.addEntity(e));

      const tm = engine.getTransformManager();
      tm.setTransform(floor, mat4TRS(0, -1.65, 0, 0, 0, 0, 12, 0.2, 10));

      // Frame A (t = 0)
      tm.setTransform(cRed, mat4TRS(-2.3, 0.0, 0, 0.35, 0.5, 0.0, 1, 1, 1));
      tm.setTransform(cGreen, mat4TRS(0.0, 0.2, 0, 0.4, 0.8, 0.2, 1, 1, 1));
      tm.setTransform(cBlue, mat4TRS(2.3, -0.1, 0, 0.25, -0.6, 0.3, 1, 1, 1));
      camera.lookAt([0, 2.2, 6.8], [0, -0.2, 0], [0, 1, 0]);

      const frameA = await renderAndReadPixels(
        engine, renderer, surface, surface.getSwapChain(), view, W, H,
      );

      // Frame B (orbited camera + rotated/translated cubes)
      tm.setTransform(cRed, mat4TRS(-2.3, 0.55, 0, 0.9, 1.4, 0.2, 1, 1, 1));
      tm.setTransform(cGreen, mat4TRS(0.0, -0.25, 0.4, 1.1, 1.9, 0.5, 1, 1, 1));
      tm.setTransform(cBlue, mat4TRS(2.3, 0.45, -0.3, 0.7, 0.5, 1.2, 1, 1, 1));
      camera.lookAt([2.1, 2.5, 6.4], [0, -0.2, 0], [0, 1, 0]);

      const frameB = await renderAndReadPixels(
        engine, renderer, surface, surface.getSwapChain(), view, W, H,
      );

      await sendFrameToWindow(
        previewWin,
        W,
        H,
        'Visual Test 2/5 — Multi-Object 3D Scene + Transform Animation',
        frameA,
      );

      let redPixels = 0, greenPixels = 0, bluePixels = 0, diffPixels = 0;
      for (let i = 0; i < frameA.length; i += 4) {
        const r = frameA[i], g = frameA[i + 1], b = frameA[i + 2];
        if (r > 180 && g < 90 && b < 90) redPixels++;
        if (g > 180 && r < 90 && b < 120) greenPixels++;
        if (b > 190 && r < 90 && g > 80) bluePixels++;
        if (
          Math.abs(frameA[i] - frameB[i]) > 20 ||
          Math.abs(frameA[i + 1] - frameB[i + 1]) > 20 ||
          Math.abs(frameA[i + 2] - frameB[i + 2]) > 20
        ) {
          diffPixels++;
        }
      }
      const animDeltaRatio = diffPixels / (W * H);
      console.log(`  RedPx=${redPixels} GreenPx=${greenPixels} BluePx=${bluePixels} AnimDelta=${(animDeltaRatio * 100).toFixed(1)}%`);

      assert(redPixels > 2500, `Expected >2500 red cube pixels, got ${redPixels}`);
      assert(greenPixels > 2500, `Expected >2500 green cube pixels, got ${greenPixels}`);
      assert(bluePixels > 2000, `Expected >2000 blue cube pixels, got ${bluePixels}`);
      assert(animDeltaRatio > 0.06, `Expected >6% pixel delta after 3D transform/camera animation, got ${animDeltaRatio}`);

      const outPng = path.join(screenshotDir, 'visual_2_colored_3d_scene.png');
      fs.writeFileSync(outPng, encodeRgbaToPng(frameA, W, H));
      console.log(`  Saved PNG: ${outPng}`);
    });

    // ── Visual Test 3: 7x5 PBR Sphere Grid + Sunlight + IBL + ToneMapping/FXAA ──
    await runVisualTest('3. 7x5 PBR Metallic/Roughness Spheres + Sun + IBL + FXAA (960x540)', async (track) => {
      const W = 960, H = 540;
      const engine = filament.createEngine({ backend: 'opengl', featureLevel: 1 });
      const surface = engine.createRenderSurface(W, H);
      track(engine, surface);

      const renderer = engine.createRenderer();
      const scene = engine.createScene();
      const view = engine.createView();
      const camera = engine.createCamera();
      renderer.setClearOptions(true, 0.03, 0.04, 0.08, 1.0);

      view.setRenderTarget(surface);
      view.setScene(scene);
      view.setCamera(camera);
      view.setViewport(0, 0, W, H);
      view.setPostProcessingEnabled(true);
      camera.setExposure(16, 1 / 125, 100);
      camera.setProjection(36, W / H, 0.1, 100);
      camera.lookAt([0.9, 1.1, 8.8], [0, 0, 0], [0, 1, 0]);

      const material = engine.createMaterial(
        fs.readFileSync(path.join(ROOT_DIR, 'materials', 'lit_opaque.filamat')),
      );

      const sun = engine.createLight({
        type: 'sun',
        color: [1.0, 0.95, 0.88],
        intensity: 115000,
        direction: [-0.55, -0.85, -0.75],
        sunAngularRadius: 1.9,
      });
      scene.addEntity(sun);

      const sh = new Float32Array([
        0.68, 0.70, 0.78,
        0.26, 0.28, 0.34,  -0.10, -0.10, -0.05,  0.42, 0.45, 0.54,
        0.05, 0.05, 0.06,  -0.08, -0.08, -0.04,  0.15, 0.15, 0.19,
       -0.02,-0.02,-0.01,   0.10,  0.10,  0.13,
      ]);
      engine.setIndirectLight(sh, 32000);
      scene.setIndirectLight();

      engine.setSkybox(0.04, 0.05, 0.10, 1.0);
      scene.setSkybox();

      const COLS = 7, ROWS = 5, SPACING = 1.15;
      const palette = [
        [0.98, 0.78, 0.32], // gold
        [0.92, 0.34, 0.28], // copper/crimson
        [0.88, 0.91, 0.95], // silver/chrome
        [0.28, 0.72, 0.95], // sapphire
        [0.35, 0.88, 0.58], // emerald
      ];

      const tm = engine.getTransformManager();
      for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
          const metallic = col / (COLS - 1);
          const roughness = Math.max(0.05, row / (ROWS - 1));
          const inst = material.createInstance();
          inst.setFloat3Parameter('baseColor', palette[row % palette.length]);
          inst.setFloatParameter('metallic', metallic);
          inst.setFloatParameter('roughness', roughness);

          const px = (col - (COLS - 1) / 2) * SPACING;
          const py = ((ROWS - 1) / 2 - row) * SPACING;
          const ent = makeSphere(engine, inst, 0.45, 32, 18);
          scene.addEntity(ent);
          tm.setTransform(ent, mat4TRS(px, py, 0, 0, 0, 0, 1, 1, 1));
        }
      }

      const pixels = await renderAndReadPixels(
        engine, renderer, surface, surface.getSwapChain(), view, W, H,
      );

      await sendFrameToWindow(
        previewWin,
        W,
        H,
        'Visual Test 3/5 — 7x5 PBR Spheres · Sunlight + IBL + ACES ToneMapping + FXAA',
        pixels,
      );

      const bg = sampleScreenPixel(pixels, W, H, 10, 10);
      let litPixels = 0;
      let maxChannel = 0;
      let brightHighlights = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
        if (r > maxChannel) maxChannel = r;
        if (g > maxChannel) maxChannel = g;
        if (b > maxChannel) maxChannel = b;
        if (
          Math.abs(r - bg[0]) > 14 ||
          Math.abs(g - bg[1]) > 14 ||
          Math.abs(b - bg[2]) > 14
        ) {
          litPixels++;
        }
        if (r > 210 || g > 210 || b > 210) {
          brightHighlights++;
        }
      }
      const litRatio = litPixels / (W * H);
      console.log(`  SkyboxBG=${JSON.stringify(bg)} LitSphereCoverage=${(litRatio * 100).toFixed(1)}% MaxChannel=${maxChannel} SpecularHighlightPx=${brightHighlights}`);

      assert(litRatio > 0.22, `Expected >22% lit PBR sphere coverage, got ${litRatio}`);
      assert(maxChannel > 210, `Expected bright PBR specular highlights (>210), got ${maxChannel}`);
      assert(brightHighlights > 400, `Expected >400 specular highlight pixels, got ${brightHighlights}`);

      const outPng = path.join(screenshotDir, 'visual_3_pbr_spheres_ibl.png');
      fs.writeFileSync(outPng, encodeRgbaToPng(pixels, W, H));
      console.log(`  Saved PNG: ${outPng}`);
    });

    // ── Visual Test 4: Procedural RGBA Texture Upload & UV Sampling ──
    await runVisualTest('4. Procedural RGBA Texture Upload & UV Quad Sampling (800x600)', async (track) => {
      const W = 800, H = 600;
      const engine = filament.createEngine({ backend: 'opengl', featureLevel: 1 });
      const surface = engine.createRenderSurface(W, H);
      track(engine, surface);

      const renderer = engine.createRenderer();
      const scene = engine.createScene();
      const view = engine.createView();
      const camera = engine.createCamera();
      renderer.setClearOptions(true, 0.06, 0.07, 0.11, 1.0);

      view.setRenderTarget(surface);
      view.setScene(scene);
      view.setCamera(camera);
      view.setViewport(0, 0, W, H);
      view.setPostProcessingEnabled(false);
      camera.setProjection(40, W / H, 0.1, 100);
      camera.lookAt([0, 0, 3.0], [0, 0, 0], [0, 1, 0]);

      // Build 128x128 4-quadrant high-contrast checkerboard texture
      const TW = 128, TH = 128;
      const texData = new Uint8Array(TW * TH * 4);
      const quadColors = [
        [245, 70, 90],   // Coral Red
        [45, 220, 235],  // Electric Cyan
        [250, 200, 55],  // Amber Gold
        [165, 85, 245],  // Vivid Violet
      ];
      for (let y = 0; y < TH; y++) {
        for (let x = 0; x < TW; x++) {
          const cell = ((x >> 4) + (y >> 4)) & 1;
          const qIdx = (y >= TH / 2 ? 2 : 0) + (x >= TW / 2 ? 1 : 0);
          const base = quadColors[qIdx];
          const scale = cell ? 1.0 : 0.38;
          const off = (y * TW + x) * 4;
          texData[off] = Math.round(base[0] * scale);
          texData[off + 1] = Math.round(base[1] * scale);
          texData[off + 2] = Math.round(base[2] * scale);
          texData[off + 3] = 255;
        }
      }

      const tex = engine.createTexture({
        width: TW,
        height: TH,
        levels: 1,
        format: 'rgba8',
        sampler: '2d',
      });
      tex.setImage(0, texData, TW, TH);

      const material = engine.createMaterial(
        fs.readFileSync(path.join(ROOT_DIR, 'materials', 'sdl', 'bakedTexture.filamat')),
      );
      const inst = material.createInstance();
      inst.setTextureParameter('albedo', tex);

      // Interleaved position (float3) + uv0 (float2) = 20 bytes stride
      const verts = new Float32Array([
        -1.05, -0.85, 0.0,  0.0, 0.0,
         1.05, -0.85, 0.0,  1.0, 0.0,
         1.05,  0.85, 0.0,  1.0, 1.0,
        -1.05,  0.85, 0.0,  0.0, 1.0,
      ]);
      const vb = engine.createVertexBuffer({
        vertexCount: 4,
        attributes: [
          { name: 'position', type: 'float3', offset: 0, stride: 20 },
          { name: 'uv0', type: 'float2', offset: 12, stride: 20 },
        ],
        data: verts,
      });
      const ib = engine.createIndexBuffer({
        indexCount: 6,
        indexType: 'uint16',
        data: new Uint16Array([0, 1, 2, 0, 2, 3]),
      });
      const quad = engine.buildRenderable({
        vertexBuffer: vb,
        indexBuffer: ib,
        materialInstance: inst,
        indexCount: 6,
      });
      scene.addEntity(quad);

      const pixels = await renderAndReadPixels(
        engine, renderer, surface, surface.getSwapChain(), view, W, H,
      );

      await sendFrameToWindow(
        previewWin,
        W,
        H,
        'Visual Test 4/5 — Procedural 128x128 RGBA Texture Upload & UV Sampling',
        pixels,
      );

      // Also capture live BrowserWindow screenshot via webContents.capturePage() if visible
      try {
        const nativeImg = await previewWin.webContents.capturePage();
        if (!nativeImg.isEmpty()) {
          const bwPng = nativeImg.toPNG();
          if (bwPng && bwPng.length > 1000) {
            const bwPath = path.join(screenshotDir, 'visual_5_browserwindow_live.png');
            fs.writeFileSync(bwPath, bwPng);
            console.log(`  Captured live BrowserWindow screenshot (${bwPng.length} bytes): ${bwPath}`);
          }
        }
      } catch {}

      let coralCount = 0, cyanCount = 0, goldCount = 0, violetCount = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
        if (r > 200 && g < 110 && b < 120) coralCount++;
        if (r < 90 && g > 180 && b > 190) cyanCount++;
        if (r > 200 && g > 160 && b < 100) goldCount++;
        if (r > 130 && g < 120 && b > 200) violetCount++;
      }
      console.log(`  Sampled Quadrants -> Coral=${coralCount} Cyan=${cyanCount} Gold=${goldCount} Violet=${violetCount}`);

      assert(coralCount > 3000 && cyanCount > 3000 && goldCount > 3000 && violetCount > 3000,
        `Expected all 4 texture quadrants sampled (>3000 px each), got ${coralCount}/${cyanCount}/${goldCount}/${violetCount}`);

      const outPng = path.join(screenshotDir, 'visual_4_textured_quad.png');
      fs.writeFileSync(outPng, encodeRgbaToPng(pixels, W, H));
      console.log(`  Saved PNG: ${outPng}`);
    });

    // ── Visual Test 5: Runtime MaterialBuilder -> matc v81 -> GPU Render ──
    await runVisualTest('5. Runtime MaterialSourceBuilder -> matc v81 Compile -> GPU Render', async (track) => {
      const { MaterialSourceBuilder, MaterialCompiler } = filament.materialBuilder;
      const W = 320, H = 240;
      const engine = filament.createEngine({ backend: 'opengl', featureLevel: 1 });
      const surface = engine.createRenderSurface(W, H);
      track(engine, surface);

      const matcPath = process.env.MATC_PATH || path.join(ROOT_DIR, 'filament', 'install', 'bin', 'matc');
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'filament-rt-mat-'));
      let filamat;
      try {
        const srcPath = path.join(tmpDir, 'runtime_emerald.mat');
        const outPath = path.join(tmpDir, 'runtime_emerald.filamat');
        MaterialSourceBuilder.generateFile(
          {
            name: 'RuntimeEmeraldUnlit',
            shadingModel: 'unlit',
            doubleSided: true,
            parameters: [{ name: 'tint', type: 'float3' }],
            fragmentShader: `
              void material(inout MaterialInputs material) {
                prepareMaterial(material);
                material.baseColor = vec4(materialParams.tint, 1.0);
              }
            `,
          },
          srcPath,
        );
        await MaterialCompiler.compile(srcPath, outPath, {
          platform: 'desktop',
          optimize: true,
          matcPath,
        });
        filamat = await MaterialCompiler.load(outPath);
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
      assert(filamat && filamat.byteLength > 1000, 'Expected compiled .filamat > 1KB');

      const mat = engine.createMaterial(filamat);
      const inst = mat.createInstance();
      inst.setFloat3Parameter('tint', [0.12, 0.94, 0.62]);

      const renderer = engine.createRenderer();
      const scene = engine.createScene();
      const view = engine.createView();
      const camera = engine.createCamera();
      renderer.setClearOptions(true, 0.02, 0.02, 0.04, 1.0);
      view.setRenderTarget(surface);
      view.setScene(scene);
      view.setCamera(camera);
      view.setViewport(0, 0, W, H);
      view.setPostProcessingEnabled(false);
      camera.setProjection(45, W / H, 0.1, 100);
      camera.lookAt([0, 0, 2.2], [0, 0, 0], [0, 1, 0]);

      const vb = engine.createVertexBuffer({
        vertexCount: 3,
        attributes: [{ name: 'position', type: 'float3', offset: 0, stride: 12 }],
        data: new Float32Array([0, 0.75, 0, -0.75, -0.65, 0, 0.75, -0.65, 0]),
      });
      const ib = engine.createIndexBuffer({
        indexCount: 3,
        indexType: 'uint16',
        data: new Uint16Array([0, 1, 2]),
      });
      scene.addEntity(
        engine.buildRenderable({
          vertexBuffer: vb,
          indexBuffer: ib,
          materialInstance: inst,
          indexCount: 3,
        }),
      );

      const pixels = await renderAndReadPixels(
        engine, renderer, surface, surface.getSwapChain(), view, W, H,
      );
      const mid = sampleScreenPixel(pixels, W, H, W / 2, H / 2);
      console.log(`  Runtime-compiled shader center pixel=${JSON.stringify(mid)} (.filamat=${filamat.byteLength} bytes)`);
      assert(mid[1] > 180 && mid[2] > 100 && mid[0] < 80, `Expected emerald center pixel, got ${mid}`);
    });
  } finally {
    if (previewWin && !previewWin.isDestroyed()) {
      previewWin.destroy();
    }
    if (!keepScreenshots) {
      try { fs.rmSync(screenshotDir, { recursive: true, force: true }); } catch {}
    }
  }

  console.log('==============================================');
  console.log(`Visual Tests Passed: ${passed}`);
  console.log(`Visual Tests Failed: ${failed}`);
  console.log('==============================================');

  app.exit(failed > 0 ? 1 : 0);
});
