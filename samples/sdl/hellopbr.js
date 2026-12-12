/**
 * Port of Filament's hellopbr.cpp SDL sample
 *
 * Renders a PBR sphere with sun light and IBL.
 * Uses the same material parameters and lighting as the C++ original.
 *
 * NOTE: The original uses Suzanne mesh + IBL cubemap from KTX.
 * This port uses a procedural sphere + SH-based IBL (no cubemap reflections).
 * For full fidelity, KTX cubemap loading is needed.
 *
 * Usage:
 *   electron-chromium/src/out/Testing/electron examples_sdl/hellopbr.js
 */

const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const W = 1024, H = 768;

app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: W, height: H, title: 'hellopbr — Filament SDL port',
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
  hud.textContent='hellopbr | '+fps+' fps';
});
</script></body></html>`;

  win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  win.webContents.on('did-finish-load', () => { try { run(win); } catch(e) { console.error(e); } });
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
  const pos=[], tan=[], idx=[];
  for (let st=0;st<=stacks;st++) {
    const phi=(st/stacks)*Math.PI, sp=Math.sin(phi), cp=Math.cos(phi);
    for (let sl=0;sl<=slices;sl++) {
      const th=(sl/slices)*Math.PI*2, sth=Math.sin(th), cth=Math.cos(th);
      const nx=cth*sp, ny=cp, nz=sth*sp;
      pos.push(radius*nx, radius*ny, radius*nz);
      const tx=-sth, ty=0, tz=cth;
      const bx=ny*tz-nz*ty, by=nz*tx-nx*tz, bz=nx*ty-ny*tx;
      const tr=tx+by+nz;
      let qx,qy,qz,qw;
      if(tr>0){const s=.5/Math.sqrt(tr+1);qw=.25/s;qx=(bz-ny)*s;qy=(nx-tz)*s;qz=(ty-bx)*s;}
      else if(tx>by&&tx>nz){const s=2*Math.sqrt(1+tx-by-nz);qw=(bz-ny)/s;qx=.25*s;qy=(ty+bx)/s;qz=(nx+tz)/s;}
      else if(by>nz){const s=2*Math.sqrt(1+by-tx-nz);qw=(nx-tz)/s;qx=(ty+bx)/s;qy=.25*s;qz=(bz+ny)/s;}
      else{const s=2*Math.sqrt(1+nz-tx-by);qw=(ty-bx)/s;qx=(nx+tz)/s;qy=(bz+ny)/s;qz=.25*s;}
      const l=Math.sqrt(qx*qx+qy*qy+qz*qz+qw*qw);
      tan.push(qx/l,qy/l,qz/l,qw/l);
    }
  }
  for(let st=0;st<stacks;st++) for(let sl=0;sl<slices;sl++){
    const a=st*(slices+1)+sl, b=a+slices+1;
    idx.push(a,b,a+1, b,b+1,a+1);
  }
  const vc=pos.length/3, stride=28;
  const buf=new ArrayBuffer(vc*stride), fv=new Float32Array(buf);
  for(let i=0;i<vc;i++){const o=i*7;
    fv[o]=pos[i*3];fv[o+1]=pos[i*3+1];fv[o+2]=pos[i*3+2];
    fv[o+3]=tan[i*4];fv[o+4]=tan[i*4+1];fv[o+5]=tan[i*4+2];fv[o+6]=tan[i*4+3];
  }
  const vb=engine.createVertexBuffer({vertexCount:vc,
    attributes:[{name:'position',type:'float3',offset:0,stride},{name:'tangents',type:'float4',offset:12,stride}],
    data:new Float32Array(buf)});
  const ib=engine.createIndexBuffer({indexCount:idx.length,indexType:'uint16',data:new Uint16Array(idx)});
  return engine.buildRenderable({vertexBuffer:vb,indexBuffer:ib,materialInstance:mat,indexCount:idx.length});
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
  view.setPostProcessingEnabled(false);
  camera.setExposure(16, 1/125, 100);

  // Load PBR material
  const matPath = path.resolve(__dirname, '..', '..', 'materials', 'lit_opaque.filamat');
  const material = engine.createMaterial(fs.readFileSync(matPath));

  // Same parameters as C++ hellopbr sample
  const mi = material.createInstance();
  mi.setFloat3Parameter('baseColor', [0.8, 0.25, 0.2]);
  mi.setFloatParameter('metallic', 0.0);
  mi.setFloatParameter('roughness', 0.6);

  // Create sphere
  const entity = makeSphere(engine, mi, 1.5, 64, 32);
  if (entity > 0) scene.addEntity(entity);
  console.log('Sphere entity:', entity);

  // Sun light — same as C++ sample
  const sun = engine.createLight({
    type: 'sun',
    color: [0.955, 0.828, 0.770],
    intensity: 110000,
    direction: [0.6, -1.0, -0.8],
    sunAngularRadius: 1.9,
    castShadows: false,
  });
  if (sun > 0) scene.addEntity(sun);
  console.log('Sun entity:', sun);

  // IBL
  const sh = [
    0.5, 0.5, 0.55,  0.2, 0.2, 0.25,  -0.05,-0.05,-0.02,
    0.3, 0.32, 0.38,  0.03, 0.03, 0.03,  -0.06,-0.06,-0.03,
    0.1, 0.1, 0.12,  -0.01,-0.01,-0.005,  0.07, 0.07, 0.08,
  ];
  engine.setIndirectLight(sh, 30000);
  scene.setIndirectLight();

  const tm = engine.getTransformManager();

  // Camera setup — orbit around the sphere
  const t0 = Date.now();

  function frame() {
    if (win.isDestroyed() || engine.isDestroyed) return;
    const t = (Date.now() - t0) / 1000;

    // Rotate sphere
    if (entity > 0) {
      tm.setTransform(entity, mat4TRS(0, 0, 0, 0, t, 0, 1, 1, 1));
    }

    // Camera orbits slowly
    const a = t * 0.2;
    const cd = 5;
    camera.setProjection(45, W / H, 0.1, 100);
    camera.lookAt(
      [Math.sin(a) * cd, 1, Math.cos(a) * cd],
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
