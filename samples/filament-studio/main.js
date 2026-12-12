/**
 * Filament PBR Studio — Pure Native Electron 46 + Google Filament v1.81.2 Flagship Demo
 *
 * Showcases 100% of our native C++20 `require('electron').filament` capabilities:
 *   - OpenGL 4.6 & Vulkan 1.3 live backend switching
 *   - Runtime `matc` (MATERIAL_VERSION = 81) shader compilation & hot-reload
 *   - Procedural 3D scenes + Wavefront .obj & glTF .glb model loading
 *   - Dynamic SRGB8_A8 textures with live `texture.setImage()` updates
 *   - Sun + Directional Rim + Orbiting Point Light + 9-Band SH IBL + Skybox
 *   - Perspective & Orthographic Camera + Physical Exposure (EV)
 *   - ACES Tone Mapping + FXAA toggle & TransformManager animations
 *   - Zero-copy RenderSurface readback + Native PNG snapshot export
 *
 * Usage:
 *   ./scripts/run-example.sh studio
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { app, BrowserWindow, ipcMain, dialog, nativeImage } = require('electron');
const {
  createSphereMesh,
  createTorusKnotMesh,
  createTorusMesh,
  createBoxMesh,
  createPlaneMesh,
  generateProceduralTexture,
  parseOBJ,
  parseGLB,
} = require('./geometry');

const ROOT_DIR = path.resolve(__dirname, '../..');
const MATC_BIN = path.join(ROOT_DIR, 'filament', 'install', 'bin', 'matc');
const DEFAULT_MAT_SRC = path.join(__dirname, 'materials', 'studio_pbr.mat');
const DEFAULT_FILAMAT = path.join(__dirname, 'materials', 'studio_pbr.filamat');

// ─── Environment / 9-Band SH IBL Presets ────────────────────────────────────

const IBL_PRESETS = {
  studio: {
    name: 'Studio Neutral',
    skybox: [0.09, 0.11, 0.15, 1.0],
    sunColor: [1.0, 0.96, 0.90],
    sunIntensity: 110000,
    rimColor: [0.52, 0.72, 1.0],
    rimIntensity: 38000,
    pointColor: [1.0, 0.65, 0.35],
    iblIntensity: 34000,
    sh: [
       0.72,  0.74,  0.78,
       0.22,  0.24,  0.28,
      -0.08, -0.08, -0.05,
       0.35,  0.37,  0.42,
       0.05,  0.05,  0.05,
      -0.06, -0.06, -0.04,
       0.14,  0.14,  0.16,
      -0.02, -0.02, -0.01,
       0.09,  0.09,  0.11,
    ],
  },
  sunset: {
    name: 'Golden Sunset',
    skybox: [0.16, 0.08, 0.11, 1.0],
    sunColor: [1.0, 0.70, 0.40],
    sunIntensity: 130000,
    rimColor: [0.45, 0.50, 0.98],
    rimIntensity: 48000,
    pointColor: [0.35, 0.75, 1.0],
    iblIntensity: 29000,
    sh: [
       0.78,  0.52,  0.40,
       0.35,  0.18,  0.08,
      -0.12, -0.10, -0.04,
       0.44,  0.28,  0.16,
       0.08,  0.05,  0.03,
      -0.09, -0.06, -0.02,
       0.18,  0.12,  0.08,
      -0.03, -0.02, -0.01,
       0.12,  0.08,  0.05,
    ],
  },
  alpine: {
    name: 'Alpine Cool',
    skybox: [0.08, 0.14, 0.22, 1.0],
    sunColor: [0.92, 0.96, 1.0],
    sunIntensity: 115000,
    rimColor: [0.70, 0.88, 1.0],
    rimIntensity: 44000,
    pointColor: [1.0, 0.82, 0.55],
    iblIntensity: 38000,
    sh: [
       0.62,  0.70,  0.84,
       0.18,  0.22,  0.30,
      -0.10, -0.08, -0.04,
       0.32,  0.38,  0.50,
       0.04,  0.05,  0.06,
      -0.06, -0.06, -0.04,
       0.13,  0.15,  0.19,
      -0.02, -0.02, -0.01,
       0.09,  0.10,  0.13,
    ],
  },
  neon: {
    name: 'Cyber Neon',
    skybox: [0.025, 0.025, 0.06, 1.0],
    sunColor: [0.28, 0.88, 1.0],
    sunIntensity: 95000,
    rimColor: [1.0, 0.18, 0.72],
    rimIntensity: 72000,
    pointColor: [1.0, 0.25, 0.80],
    iblIntensity: 22000,
    sh: [
       0.34,  0.26,  0.56,
       0.30,  0.10,  0.40,
      -0.12,  0.16,  0.22,
       0.18,  0.34,  0.48,
       0.08,  0.03,  0.10,
      -0.06,  0.08,  0.09,
       0.12,  0.10,  0.19,
      -0.03,  0.02,  0.03,
       0.09,  0.06,  0.14,
    ],
  },
};

// ─── Matrix Helper ──────────────────────────────────────────────────────────

function mat4TRS(tx, ty, tz, rx, ry, rz, sx, sy, sz) {
  const cx = Math.cos(rx), sx_ = Math.sin(rx);
  const cy = Math.cos(ry), sy_ = Math.sin(ry);
  const cz = Math.cos(rz), sz_ = Math.sin(rz);
  const r00 = cy * cz + sy_ * sx_ * sz_;
  const r01 = cx * sz_;
  const r02 = -sy_ * cz + cy * sx_ * sz_;
  const r10 = -cy * sz_ + sy_ * sx_ * cz;
  const r11 = cx * cz;
  const r12 = sy_ * sz_ + cy * sx_ * cz;
  const r20 = sy_ * cx;
  const r21 = -sx_;
  const r22 = cy * cx;
  return [
    r00 * sx, r01 * sx, r02 * sx, 0,
    r10 * sy, r11 * sy, r12 * sy, 0,
    r20 * sz, r21 * sz, r22 * sz, 0,
    tx, ty, tz, 1,
  ];
}

// ─── Native Filament Studio Engine ──────────────────────────────────────────

class FilamentStudio {
  constructor(win) {
    this.win = win;
    this.filament = require('electron').filament;

    this.width = 1040;
    this.height = 700;
    this.pendingResize = null;
    this.backend = 'opengl';

    this.engine = null;
    this.renderer = null;
    this.scene = null;
    this.view = null;
    this.camera = null;
    this.surface = null;
    this.swapChain = null;
    this.hwSwapChain = null;
    this.viewportBounds = { x: 0, y: 44, width: 1040, height: 700 };
    this.presentationMode = 'canvas'; // 'canvas' | 'swapchain'
    this.tm = null;

    this.material = null;
    this.currentFilamatBuffer = fs.readFileSync(DEFAULT_FILAMAT);
    this.currentMatSource = fs.readFileSync(DEFAULT_MAT_SRC, 'utf8');

    this.albedoTexture = null;
    this.floorTexture = null;
    this.planetTexture = null;

    this.sunEntity = 0;
    this.rimEntity = 0;
    this.pointEntity = 0;

    this.sceneObjects = []; // { entity, vb, ib, matInst, role, basePos, meta }
    this.customMesh = null;
    this.customMeshName = null;

    this.readbacksInFlight = 0;
    this.ipcInFlight = 0;
    this.ringSize = 4;
    this.ringBuffers = [];
    this.ringBusy = new Uint8Array(4);
    this.ringHead = 0;
    this.ringByteLen = 0;
    this.hwFrames = 0;
    this.hwFpsTime = performance.now();
    this.hwFps = 0;
    this.pendingSnapshotResolve = null;
    this.timerId = null;
    this.running = false;
    this.startTime = Date.now();
    this.lastPixels = null;
    this.lastWidth = 0;
    this.lastHeight = 0;
    this.totalTris = 0;

    this.cameraOrbit = {
      yaw: 0.62,
      pitch: 0.34,
      distance: 7.4,
      target: [0, 1.35, 0],
      fov: 42,
      ortho: false,
      autoOrbit: true,
    };

    this.settings = {
      sceneId: 'hero',
      preset: 'studio',
      texturePattern: 'brushed',
      useTexture: true,
      baseColor: [0.95, 0.78, 0.42],
      metallic: 0.38,
      roughness: 0.22,
      reflectance: 0.72,
      clearCoat: 0.55,
      clearCoatRoughness: 0.12,
      postProcessing: true,
      pointLight: true,
      sunAzimuth: 42,
      sunElevation: 48,
      sunIntensity: 110000,
      iblIntensity: 34000,
      exposureEV: 0.0,
    };
  }

  initEngine(backend = this.backend) {
    this.destroyEngine();
    this.backend = backend;

    this.engine = this.filament.createEngine({ backend: this.backend, featureLevel: 1 });
    this.renderer = this.engine.createRenderer();
    this.scene = this.engine.createScene();
    this.view = this.engine.createView();
    this.camera = this.engine.createCamera();
    this.surface = this.engine.createRenderSurface(this.width, this.height);
    this.swapChain = this.surface.getSwapChain();
    this.tm = this.engine.getTransformManager();

    this.renderer.setClearOptions(true, 0.05, 0.06, 0.09, 1.0);
    this.configurePresentationTarget();
    this.view.setScene(this.scene);
    this.view.setCamera(this.camera);
    this.view.setPostProcessingEnabled(this.settings.postProcessing);

    this.material = this.engine.createMaterial(this.currentFilamatBuffer);

    const texData = generateProceduralTexture(this.settings.texturePattern, 256);
    this.albedoTexture = this.engine.createTexture({
      width: texData.width, height: texData.height, levels: 1,
      format: 'SRGB8_A8', sampler: '2d', data: texData.data,
    });

    const floorData = generateProceduralTexture('checker', 256);
    this.floorTexture = this.engine.createTexture({
      width: floorData.width, height: floorData.height, levels: 1,
      format: 'SRGB8_A8', sampler: '2d', data: floorData.data,
    });

    const planetData = generateProceduralTexture('planet', 256);
    this.planetTexture = this.engine.createTexture({
      width: planetData.width, height: planetData.height, levels: 1,
      format: 'SRGB8_A8', sampler: '2d', data: planetData.data,
    });

    this.applyEnvironment();
    this.applyExposure();
    this.buildScene(this.settings.sceneId);
  }

  configurePresentationTarget() {
    if (!this.engine || this.engine.isDestroyed) return;
    if (
      this.presentationMode === 'swapchain' &&
      !this.win.isDestroyed() &&
      typeof this.engine.createChildWindowSwapChain === 'function'
    ) {
      if (!this.hwSwapChain) {
        this.hwSwapChain = this.engine.createChildWindowSwapChain(this.win, this.viewportBounds);
      } else {
        this.hwSwapChain.setBounds(
          this.viewportBounds.x, this.viewportBounds.y,
          this.viewportBounds.width, this.viewportBounds.height
        );
        this.hwSwapChain.setVisible(true);
      }
      this.view.setRenderTarget(null);
      this.view.setViewport(0, 0, this.viewportBounds.width, this.viewportBounds.height);
    } else {
      if (this.hwSwapChain) {
        try { this.hwSwapChain.setVisible(false); } catch {}
      }
      this.presentationMode = 'canvas';
      this.view.setRenderTarget(this.surface);
      this.view.setViewport(0, 0, this.width, this.height);
      this.ensureRingBuffers(this.width * this.height * 4);
    }
  }

  ensureRingBuffers(byteLen) {
    if (this.ringByteLen === byteLen && this.ringBuffers.length === this.ringSize) return;
    this.ringByteLen = byteLen;
    this.ringBuffers = Array.from({ length: this.ringSize }, () => new Uint8Array(byteLen));
    this.ringBusy.fill(0);
    this.ringHead = 0;
  }

  acquireRingSlot() {
    for (let i = 0; i < this.ringSize; i++) {
      const idx = (this.ringHead + i) % this.ringSize;
      if (!this.ringBusy[idx]) {
        this.ringBusy[idx] = 1;
        this.ringHead = (idx + 1) % this.ringSize;
        return idx;
      }
    }
    return -1;
  }

  onFrameAck() {
    if (this.ipcInFlight > 0) this.ipcInFlight--;
  }

  destroySceneObjects() {
    if (!this.engine || this.engine.isDestroyed) {
      this.sceneObjects = [];
      return;
    }
    for (const obj of this.sceneObjects) {
      try { this.scene.removeEntity(obj.entity); } catch {}
      try { this.engine.destroyEntity(obj.entity); } catch {}
      try { obj.matInst.destroy(); } catch {}
      try { obj.vb.destroy(); } catch {}
      try { obj.ib.destroy(); } catch {}
    }
    this.sceneObjects = [];
    this.totalTris = 0;
  }

  destroyEngine() {
    this.stop();
    this.readbacksInFlight = 0;
    this.ipcInFlight = 0;
    this.destroySceneObjects();

    if (this.engine && !this.engine.isDestroyed) {
      for (const id of [this.sunEntity, this.rimEntity, this.pointEntity]) {
        if (id) {
          try { this.scene.removeEntity(id); } catch {}
          try { this.engine.destroyEntity(id); } catch {}
        }
      }
      try { this.hwSwapChain?.destroy(); } catch {}
      try { this.albedoTexture?.destroy(); } catch {}
      try { this.floorTexture?.destroy(); } catch {}
      try { this.planetTexture?.destroy(); } catch {}
      try { this.material?.destroy(); } catch {}
      try { this.surface?.destroy(); } catch {}
      try { this.engine.destroy(); } catch {}
    }
    this.sunEntity = 0;
    this.rimEntity = 0;
    this.pointEntity = 0;
    this.hwSwapChain = null;
    this.albedoTexture = null;
    this.floorTexture = null;
    this.planetTexture = null;
    this.material = null;
    this.surface = null;
    this.swapChain = null;
    this.engine = null;
  }

  addMeshObject(mesh, opts = {}) {
    const vb = this.engine.createVertexBuffer({
      vertexCount: mesh.vertexCount,
      attributes: [
        { name: 'position', type: 'float3', offset: 0, stride: 36 },
        { name: 'tangents', type: 'float4', offset: 12, stride: 36 },
        { name: 'uv0', type: 'float2', offset: 28, stride: 36 },
      ],
      data: mesh.vertices,
    });
    const ib = this.engine.createIndexBuffer({
      indexCount: mesh.indices.length,
      indexType: 'uint32',
      data: mesh.indices,
    });

    const matInst = this.material.createInstance();
    this.applyMaterialParams(matInst, opts);

    const entity = this.engine.buildRenderable({
      vertexBuffer: vb,
      indexBuffer: ib,
      materialInstance: matInst,
      indexCount: mesh.indices.length,
      boundingBox: mesh.boundingBox,
      culling: false,
    });

    if (entity > 0) {
      this.scene.addEntity(entity);
      const pos = opts.position || [0, 0, 0];
      const rot = opts.rotation || [0, 0, 0];
      const scl = opts.scale || [1, 1, 1];
      this.tm.setTransform(entity, mat4TRS(pos[0], pos[1], pos[2], rot[0], rot[1], rot[2], scl[0], scl[1], scl[2]));
      const obj = { entity, vb, ib, matInst, role: opts.role || 'prop', basePos: pos, meta: opts.meta || {} };
      this.sceneObjects.push(obj);
      this.totalTris += mesh.triCount;
      return obj;
    }
    return null;
  }

  applyMaterialParams(matInst, opts = {}) {
    // Safe parameter setter (hot-reloaded custom shaders may omit optional params)
    const safe = (fn) => { try { fn(); } catch {} };
    safe(() => matInst.setTextureParameter('albedoMap', opts.texture || this.albedoTexture));
    safe(() => matInst.setFloatParameter('useTexture', opts.useTexture ? 1.0 : 0.0));
    safe(() => matInst.setFloat3Parameter('baseColor', opts.baseColor || this.settings.baseColor));
    safe(() => matInst.setFloatParameter('metallic', opts.metallic ?? this.settings.metallic));
    safe(() => matInst.setFloatParameter('roughness', Math.max(0.045, opts.roughness ?? this.settings.roughness)));
    safe(() => matInst.setFloatParameter('reflectance', opts.reflectance ?? this.settings.reflectance));
    safe(() => matInst.setFloatParameter('clearCoat', opts.clearCoat ?? this.settings.clearCoat));
    safe(() => matInst.setFloatParameter('clearCoatRoughness', Math.max(0.045, opts.clearCoatRoughness ?? this.settings.clearCoatRoughness)));
    safe(() => matInst.setFloat3Parameter('emissiveColor', opts.emissiveColor || [0, 0, 0]));
  }

  buildScene(sceneId) {
    this.settings.sceneId = sceneId;
    this.destroySceneObjects();

    if (sceneId === 'hero') {
      // Textured studio floor
      this.addMeshObject(createPlaneMesh(26, 1), {
        role: 'floor',
        texture: this.floorTexture,
        useTexture: true,
        baseColor: [0.85, 0.88, 0.94],
        metallic: 0.05,
        roughness: 0.58,
        reflectance: 0.45,
        clearCoat: 0.20,
        position: [0, 0, 0],
      });

      // Central pedestal
      this.addMeshObject(createBoxMesh(2.6, 0.28, 2.6), {
        role: 'pedestal',
        useTexture: false,
        baseColor: [0.16, 0.18, 0.22],
        metallic: 0.2,
        roughness: 0.35,
        clearCoat: 0.4,
        position: [0, 0.14, 0],
      });

      // Hero Torus Knot (controlled live by PBR inspector + custom shader)
      this.addMeshObject(createTorusKnotMesh(1.05, 0.30, 128, 24, 2, 3), {
        role: 'hero',
        texture: this.albedoTexture,
        useTexture: this.settings.useTexture,
        baseColor: this.settings.baseColor,
        metallic: this.settings.metallic,
        roughness: this.settings.roughness,
        reflectance: this.settings.reflectance,
        clearCoat: this.settings.clearCoat,
        clearCoatRoughness: this.settings.clearCoatRoughness,
        position: [0, 1.85, 0],
      });

      // Surrounding ring of 8 PBR calibration spheres (varying metallic/roughness/color)
      const sphereMesh = createSphereMesh(0.42, 32, 20);
      const colors = [
        [0.95, 0.32, 0.28], [0.96, 0.72, 0.24], [0.28, 0.82, 0.48], [0.26, 0.68, 0.96],
        [0.74, 0.42, 0.96], [0.95, 0.95, 0.95], [0.92, 0.56, 0.38], [0.35, 0.90, 0.86],
      ];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r = 3.1;
        this.addMeshObject(sphereMesh, {
          role: 'satellite',
          useTexture: false,
          baseColor: colors[i],
          metallic: i % 2 === 0 ? 0.45 : 0.08,
          roughness: 0.10 + (i / 7) * 0.55,
          clearCoat: i % 2 === 1 ? 0.85 : 0.35,
          position: [Math.cos(a) * r, 0.45, Math.sin(a) * r],
          meta: { orbitAngle: a, orbitRadius: r },
        });
      }
      this.cameraOrbit.target = [0, 1.35, 0];
      this.cameraOrbit.distance = 7.4;

    } else if (sceneId === 'orrery') {
      // Central emissive star
      this.addMeshObject(createSphereMesh(0.85, 36, 24), {
        role: 'sun_core',
        useTexture: false,
        baseColor: [1.0, 0.82, 0.35],
        metallic: 0.0,
        roughness: 0.2,
        emissiveColor: [2.4, 1.35, 0.28],
        position: [0, 1.6, 0],
      });

      // Orbital guide rings
      for (const r of [2.1, 3.4, 4.7]) {
        this.addMeshObject(createTorusMesh(r, 0.02, 80, 10), {
          role: 'ring',
          useTexture: false,
          baseColor: [0.35, 0.45, 0.65],
          metallic: 0.85,
          roughness: 0.25,
          position: [0, 1.6, 0],
        });
      }

      // 3 Orbiting planets + moon
      this.addMeshObject(createSphereMesh(0.32, 28, 18), {
        role: 'planet',
        texture: this.albedoTexture,
        useTexture: this.settings.useTexture,
        baseColor: [0.92, 0.48, 0.32],
        metallic: 0.15,
        roughness: 0.55,
        position: [2.1, 1.6, 0],
        meta: { radius: 2.1, speed: 1.15, phase: 0.3 },
      });

      this.addMeshObject(createSphereMesh(0.50, 32, 20), {
        role: 'planet',
        texture: this.planetTexture,
        useTexture: true,
        baseColor: [1.0, 1.0, 1.0],
        metallic: 0.1,
        roughness: 0.32,
        clearCoat: 0.5,
        position: [3.4, 1.6, 0],
        meta: { radius: 3.4, speed: 0.68, phase: 2.1 },
      });

      this.addMeshObject(createTorusMesh(0.82, 0.09, 48, 12), {
        role: 'planet_ring',
        useTexture: false,
        baseColor: [0.88, 0.78, 0.56],
        metallic: 0.6,
        roughness: 0.35,
        position: [3.4, 1.6, 0],
        meta: { radius: 3.4, speed: 0.68, phase: 2.1 },
      });

      this.addMeshObject(createSphereMesh(0.38, 28, 18), {
        role: 'planet',
        useTexture: false,
        baseColor: [0.60, 0.72, 0.95],
        metallic: 0.85,
        roughness: 0.16,
        position: [4.7, 1.6, 0],
        meta: { radius: 4.7, speed: 0.42, phase: 4.4 },
      });

      this.cameraOrbit.target = [0, 1.6, 0];
      this.cameraOrbit.distance = 9.5;

    } else if (sceneId === 'grid') {
      const sphereMesh = createSphereMesh(0.42, 32, 18);
      const cols = 7, rows = 5, spacing = 1.15;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          this.addMeshObject(sphereMesh, {
            role: 'matrix',
            texture: this.albedoTexture,
            useTexture: false,
            baseColor: this.settings.baseColor,
            metallic: c / (cols - 1),
            roughness: Math.max(0.05, r / (rows - 1)),
            reflectance: this.settings.reflectance,
            clearCoat: this.settings.clearCoat,
            clearCoatRoughness: this.settings.clearCoatRoughness,
            position: [(c - (cols - 1) / 2) * spacing, ((rows - 1) / 2 - r) * spacing + 2.4, 0],
          });
        }
      }
      this.cameraOrbit.target = [0, 2.4, 0];
      this.cameraOrbit.distance = 9.2;

    } else if (sceneId === 'custom' && this.customMesh) {
      this.addMeshObject(createPlaneMesh(24, 10), {
        role: 'floor',
        texture: this.floorTexture,
        useTexture: true,
        baseColor: [0.32, 0.35, 0.40],
        metallic: 0.05,
        roughness: 0.65,
        position: [0, 0, 0],
      });
      this.addMeshObject(this.customMesh, {
        role: 'hero',
        texture: this.albedoTexture,
        useTexture: this.settings.useTexture,
        baseColor: this.settings.baseColor,
        metallic: this.settings.metallic,
        roughness: this.settings.roughness,
        reflectance: this.settings.reflectance,
        clearCoat: this.settings.clearCoat,
        clearCoatRoughness: this.settings.clearCoatRoughness,
        position: [0, 0.02, 0],
      });
      this.cameraOrbit.target = [0, 1.5, 0];
      this.cameraOrbit.distance = 6.2;
    }
  }

  applyEnvironment() {
    if (!this.engine || this.engine.isDestroyed) return;
    const preset = IBL_PRESETS[this.settings.preset] || IBL_PRESETS.studio;

    for (const id of [this.sunEntity, this.rimEntity, this.pointEntity]) {
      if (id) {
        try { this.scene.removeEntity(id); } catch {}
        try { this.engine.destroyEntity(id); } catch {}
      }
    }
    this.sunEntity = 0;
    this.rimEntity = 0;
    this.pointEntity = 0;

    const az = (this.settings.sunAzimuth * Math.PI) / 180;
    const el = (this.settings.sunElevation * Math.PI) / 180;
    const dx = -Math.cos(el) * Math.cos(az);
    const dy = -Math.sin(el);
    const dz = -Math.cos(el) * Math.sin(az);

    this.sunEntity = this.engine.createLight({
      type: 'sun',
      color: preset.sunColor,
      intensity: this.settings.sunIntensity,
      direction: [dx, dy, dz],
      sunAngularRadius: 1.9,
    });
    if (this.sunEntity > 0) this.scene.addEntity(this.sunEntity);

    this.rimEntity = this.engine.createLight({
      type: 'directional',
      color: preset.rimColor,
      intensity: preset.rimIntensity,
      direction: [-dx, -0.35, -dz],
    });
    if (this.rimEntity > 0) this.scene.addEntity(this.rimEntity);

    if (this.settings.pointLight) {
      this.pointEntity = this.engine.createLight({
        type: 'point',
        color: preset.pointColor,
        intensity: 85000,
        position: [2.8, 2.8, 2.8],
        falloff: 14.0,
      });
      if (this.pointEntity > 0) this.scene.addEntity(this.pointEntity);
    }

    this.engine.setIndirectLight(preset.sh, this.settings.iblIntensity);
    this.scene.setIndirectLight();

    const sb = preset.skybox;
    this.engine.setSkybox(sb[0], sb[1], sb[2], sb[3]);
    this.scene.setSkybox();
  }

  applyExposure() {
    if (!this.camera || !this.engine || this.engine.isDestroyed) return;
    const iso = 100 * Math.pow(2, this.settings.exposureEV);
    this.camera.setExposure(16, 1 / 125, Math.max(10, Math.min(3200, iso)));
  }

  updateHeroMaterials() {
    for (const obj of this.sceneObjects) {
      if (obj.role === 'hero' || obj.role === 'matrix') {
        const opts = obj.role === 'matrix'
          ? { baseColor: this.settings.baseColor, reflectance: this.settings.reflectance, clearCoat: this.settings.clearCoat, clearCoatRoughness: this.settings.clearCoatRoughness }
          : {
              texture: this.albedoTexture,
              useTexture: this.settings.useTexture,
              baseColor: this.settings.baseColor,
              metallic: this.settings.metallic,
              roughness: this.settings.roughness,
              reflectance: this.settings.reflectance,
              clearCoat: this.settings.clearCoat,
              clearCoatRoughness: this.settings.clearCoatRoughness,
            };
        const safe = (fn) => { try { fn(); } catch {} };
        if (obj.role === 'hero') {
          safe(() => obj.matInst.setFloatParameter('useTexture', opts.useTexture ? 1.0 : 0.0));
          safe(() => obj.matInst.setFloatParameter('metallic', opts.metallic));
          safe(() => obj.matInst.setFloatParameter('roughness', Math.max(0.045, opts.roughness)));
        }
        safe(() => obj.matInst.setFloat3Parameter('baseColor', opts.baseColor));
        safe(() => obj.matInst.setFloatParameter('reflectance', opts.reflectance));
        safe(() => obj.matInst.setFloatParameter('clearCoat', opts.clearCoat));
        safe(() => obj.matInst.setFloatParameter('clearCoatRoughness', Math.max(0.045, opts.clearCoatRoughness)));
      }
    }
  }

  updateSettings(patch = {}) {
    const prevPreset = this.settings.preset;
    const prevBackend = this.backend;
    const prevScene = this.settings.sceneId;
    const prevPattern = this.settings.texturePattern;

    if (patch.preset && patch.preset !== prevPreset && IBL_PRESETS[patch.preset]) {
      const p = IBL_PRESETS[patch.preset];
      this.settings.preset = patch.preset;
      this.settings.sunIntensity = p.sunIntensity;
      this.settings.iblIntensity = p.iblIntensity;
    }
    Object.assign(this.settings, patch);

    if (patch.presentationMode && patch.presentationMode !== this.presentationMode) {
      this.presentationMode = patch.presentationMode;
      this.configurePresentationTarget();
    }
    if (patch.backend && patch.backend !== prevBackend && (patch.backend === 'opengl' || patch.backend === 'vulkan')) {
      this.initEngine(patch.backend);
      this.start();
      return this.getState();
    }

    if (!this.engine || this.engine.isDestroyed) return this.getState();

    if (patch.sceneId && patch.sceneId !== prevScene) {
      this.buildScene(patch.sceneId);
    }
    if (patch.texturePattern && patch.texturePattern !== prevPattern && this.albedoTexture) {
      // Live in-place GPU texture update via FilamentTexture.setImage()!
      const texData = generateProceduralTexture(this.settings.texturePattern, 256);
      this.albedoTexture.setImage(0, texData.data);
    }
    if ('postProcessing' in patch) {
      this.view.setPostProcessingEnabled(Boolean(this.settings.postProcessing));
    }
    if ('exposureEV' in patch) {
      this.applyExposure();
    }
    if ('preset' in patch || 'sunAzimuth' in patch || 'sunElevation' in patch || 'sunIntensity' in patch || 'iblIntensity' in patch || 'pointLight' in patch) {
      this.applyEnvironment();
    }
    if (
      'baseColor' in patch || 'metallic' in patch || 'roughness' in patch ||
      'reflectance' in patch || 'clearCoat' in patch || 'clearCoatRoughness' in patch ||
      'useTexture' in patch
    ) {
      this.updateHeroMaterials();
    }
    return this.getState();
  }

  compileAndHotReloadMaterial(matSource) {
    return new Promise((resolve) => {
      if (!fs.existsSync(MATC_BIN)) {
        return resolve({ ok: false, error: `matc compiler not found at ${MATC_BIN}` });
      }
      const tmpBase = path.join(os.tmpdir(), `filament-studio-${Date.now()}`);
      const srcPath = `${tmpBase}.mat`;
      const outPath = `${tmpBase}.filamat`;
      fs.writeFileSync(srcPath, matSource, 'utf8');

      const t0 = performance.now();
      execFile(MATC_BIN, ['-p', 'desktop', '-a', 'all', '-o', outPath, srcPath], { timeout: 15000 }, (err, stdout, stderr) => {
        const compileMs = Math.round(performance.now() - t0);
        try { fs.unlinkSync(srcPath); } catch {}

        if (err) {
          try { fs.unlinkSync(outPath); } catch {}
          return resolve({ ok: false, error: (stderr || stdout || err.message).trim(), compileMs });
        }

        try {
          const buf = fs.readFileSync(outPath);
          try { fs.unlinkSync(outPath); } catch {}

          // Hot-swap compiled material onto live Filament engine!
          const newMat = this.engine.createMaterial(buf);
          this.currentFilamatBuffer = buf;
          this.currentMatSource = matSource;

          const oldMat = this.material;
          this.material = newMat;
          this.buildScene(this.settings.sceneId);
          try { oldMat?.destroy(); } catch {}

          resolve({ ok: true, compileMs, bytes: buf.byteLength });
        } catch (loadErr) {
          resolve({ ok: false, error: loadErr.message, compileMs });
        }
      });
    });
  }

  async loadModelDialog() {
    const { canceled, filePaths } = await dialog.showOpenDialog(this.win, {
      title: 'Open 3D Model (.obj or .glb)',
      filters: [{ name: '3D Models', extensions: ['obj', 'glb'] }],
      properties: ['openFile'],
    });
    if (canceled || !filePaths || !filePaths[0]) return { ok: false, canceled: true };
    const filePath = filePaths[0];
    const ext = path.extname(filePath).toLowerCase();
    try {
      const mesh = ext === '.glb'
        ? parseGLB(fs.readFileSync(filePath))
        : parseOBJ(fs.readFileSync(filePath, 'utf8'));
      this.customMesh = mesh;
      this.customMeshName = path.basename(filePath);
      this.buildScene('custom');
      return { ok: true, name: this.customMeshName, triCount: mesh.triCount, state: this.getState() };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  async saveSnapshot() {
    if (this.presentationMode === 'swapchain' && this.running) {
      await new Promise((resolve) => {
        this.pendingSnapshotResolve = resolve;
        setTimeout(resolve, 500);
      });
    }
    if (!this.lastPixels || !this.lastWidth || !this.lastHeight) {
      return { ok: false, error: 'No rendered frame available yet.' };
    }
    const { canceled, filePath } = await dialog.showSaveDialog(this.win, {
      title: 'Save Filament Studio PNG Render',
      defaultPath: `filament-studio-${this.settings.sceneId}.png`,
      filters: [{ name: 'PNG Image', extensions: ['png'] }],
    });
    if (canceled || !filePath) return { ok: false, canceled: true };

    const rgba = this.lastPixels;
    const bgra = Buffer.allocUnsafe(rgba.length);
    for (let i = 0; i < rgba.length; i += 4) {
      bgra[i] = rgba[i + 2];
      bgra[i + 1] = rgba[i + 1];
      bgra[i + 2] = rgba[i];
      bgra[i + 3] = rgba[i + 3];
    }
    const img = nativeImage.createFromBitmap(bgra, { width: this.lastWidth, height: this.lastHeight });
    fs.writeFileSync(filePath, img.toPNG());
    return { ok: true, filePath };
  }

  requestResize(w, h, x, y) {
    if (typeof x === 'number' && typeof y === 'number') {
      this.viewportBounds = {
        x: Math.max(0, Math.round(x)),
        y: Math.max(0, Math.round(y)),
        width: Math.max(320, Math.round(w)),
        height: Math.max(240, Math.round(h)),
      };
      if (this.presentationMode === 'swapchain' && this.hwSwapChain) {
        this.hwSwapChain.setBounds(
          this.viewportBounds.x, this.viewportBounds.y,
          this.viewportBounds.width, this.viewportBounds.height
        );
        this.view?.setViewport(0, 0, this.viewportBounds.width, this.viewportBounds.height);
      }
    }
    const scale = Math.min(1, 1280 / Math.max(1, w), 760 / Math.max(1, h));
    const nw = Math.max(320, Math.round(w * scale));
    const nh = Math.max(240, Math.round(h * scale));
    if (nw === this.width && nh === this.height) return;
    this.pendingResize = { w: nw, h: nh };
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.tick();
  }

  stop() {
    this.running = false;
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    if (this.hwSwapChain) {
      try { this.hwSwapChain.setVisible(false); } catch {}
    }
  }

  tick() {
    if (!this.running || !this.engine || this.engine.isDestroyed || this.win.isDestroyed()) return;

    if (this.pendingResize && this.readbacksInFlight === 0) {
      const { w, h } = this.pendingResize;
      this.pendingResize = null;
      this.width = w;
      this.height = h;
      this.surface.resize(w, h);
      this.swapChain = this.surface.getSwapChain();
      if (this.presentationMode === 'canvas') {
        this.view.setRenderTarget(this.surface);
        this.view.setViewport(0, 0, w, h);
        this.ensureRingBuffers(w * h * 4);
      }
    }

    const t = (Date.now() - this.startTime) / 1000;

    // Animate scene transforms via TransformManager transaction
    this.tm.openLocalTransformTransaction();
    for (const obj of this.sceneObjects) {
      if (obj.role === 'hero') {
        this.tm.setTransform(obj.entity, mat4TRS(
          obj.basePos[0], obj.basePos[1] + Math.sin(t * 1.4) * 0.08, obj.basePos[2],
          t * 0.25, t * 0.55, 0, 1, 1, 1
        ));
      } else if (obj.role === 'planet') {
        const a = t * obj.meta.speed + obj.meta.phase;
        this.tm.setTransform(obj.entity, mat4TRS(
          Math.cos(a) * obj.meta.radius, 1.6, Math.sin(a) * obj.meta.radius,
          0, t * 0.9, 0, 1, 1, 1
        ));
      } else if (obj.role === 'planet_ring') {
        const a = t * obj.meta.speed + obj.meta.phase;
        this.tm.setTransform(obj.entity, mat4TRS(
          Math.cos(a) * obj.meta.radius, 1.6, Math.sin(a) * obj.meta.radius,
          0.42, t * 0.3, 0.25, 1, 1, 1
        ));
      }
    }
    this.tm.commitLocalTransformTransaction();

    // Update camera (perspective or orthographic)
    if (this.cameraOrbit.autoOrbit) {
      this.cameraOrbit.yaw += 0.004;
    }
    const activeW = this.presentationMode === 'swapchain' ? this.viewportBounds.width : this.width;
    const activeH = this.presentationMode === 'swapchain' ? this.viewportBounds.height : this.height;
    const aspect = activeW / Math.max(1, activeH);
    if (this.cameraOrbit.ortho) {
      const halfH = this.cameraOrbit.distance * 0.42;
      const halfW = halfH * aspect;
      this.camera.setProjectionOrtho(-halfW, halfW, -halfH, halfH, 0.1, 200);
    } else {
      this.camera.setProjection(this.cameraOrbit.fov, aspect, 0.1, 200);
    }

    const cp = Math.cos(this.cameraOrbit.pitch);
    const eye = [
      this.cameraOrbit.target[0] + Math.sin(this.cameraOrbit.yaw) * cp * this.cameraOrbit.distance,
      this.cameraOrbit.target[1] + Math.sin(this.cameraOrbit.pitch) * this.cameraOrbit.distance,
      this.cameraOrbit.target[2] + Math.cos(this.cameraOrbit.yaw) * cp * this.cameraOrbit.distance,
    ];
    this.camera.lookAt(eye, this.cameraOrbit.target, [0, 1, 0]);

    const activeSwapChain = (this.presentationMode === 'swapchain' && this.hwSwapChain)
      ? this.hwSwapChain
      : this.swapChain;

    const tStart = performance.now();
    if (this.renderer.beginFrame(activeSwapChain)) {
      this.renderer.render(this.view);

      if (this.presentationMode === 'swapchain') {
        if (this.pendingSnapshotResolve) {
          const resolveSnap = this.pendingSnapshotResolve;
          this.pendingSnapshotResolve = null;
          const sw = this.viewportBounds.width, sh = this.viewportBounds.height;
          this.renderer.readPixels(0, 0, sw, sh, (pixels) => {
            this.lastPixels = Buffer.from(pixels.buffer, pixels.byteOffset, pixels.byteLength);
            this.lastWidth = sw;
            this.lastHeight = sh;
            resolveSnap();
          });
        }
        this.renderer.endFrame();
        const gpuMs = Math.round((performance.now() - tStart) * 100) / 100;
        this.hwFrames++;
        const now = performance.now();
        if (now - this.hwFpsTime >= 250) {
          this.hwFps = Math.round((this.hwFrames * 1000) / (now - this.hwFpsTime));
          this.hwFrames = 0;
          this.hwFpsTime = now;
          this.win.webContents.send('studio:telemetry', {
            fps: this.hwFps,
            frameMs: gpuMs,
            width: activeW,
            height: activeH,
            backend: this.backend,
            entityCount: this.sceneObjects.length,
            triCount: this.totalTris,
            ortho: this.cameraOrbit.ortho,
            presentationMode: 'swapchain',
          });
        }
      } else {
        if (!this.pendingResize && this.readbacksInFlight < 3 && this.ipcInFlight < 2) {
          const slot = this.acquireRingSlot();
          if (slot !== -1) {
            const cw = this.width, ch = this.height;
            const targetBuf = this.ringBuffers[slot];
            this.readbacksInFlight++;
            this.renderer.readPixelsFromRenderTarget(this.surface, 0, 0, cw, ch, (pixels) => {
              this.readbacksInFlight--;
              this.ringBusy[slot] = 0;
              if (!this.running || this.win.isDestroyed()) return;
              const buf = Buffer.from(pixels.buffer, pixels.byteOffset, pixels.byteLength);
              this.lastPixels = buf;
              this.lastWidth = cw;
              this.lastHeight = ch;
              if (this.ipcInFlight < 2) {
                this.ipcInFlight++;
                this.win.webContents.send('studio:frame', {
                  pixels: buf,
                  width: cw,
                  height: ch,
                  frameMs: Math.round((performance.now() - tStart) * 10) / 10,
                  backend: this.backend,
                  entityCount: this.sceneObjects.length,
                  triCount: this.totalTris,
                  ortho: this.cameraOrbit.ortho,
                  presentationMode: 'canvas',
                });
              }
            }, targetBuf);
          }
        }
        this.renderer.endFrame();
      }
    }

    this.timerId = setTimeout(() => this.tick(), 6);
  }

  getState() {
    return {
      backend: this.backend,
      presentationMode: this.presentationMode,
      settings: { ...this.settings },
      camera: { ...this.cameraOrbit },
      presets: Object.entries(IBL_PRESETS).map(([id, p]) => ({ id, name: p.name })),
      matSource: this.currentMatSource,
      matcAvailable: fs.existsSync(MATC_BIN),
      customMeshName: this.customMeshName,
    };
  }
}

// ─── Electron App Lifecycle ─────────────────────────────────────────────────

app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: 1420,
    height: 860,
    minWidth: 960,
    minHeight: 620,
    backgroundColor: '#0c0f15',
    title: 'Filament PBR Studio — Electron 46 + Google Filament v1.81.2',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });
  win.setMenu(null);

  const studio = new FilamentStudio(win);

  ipcMain.handle('studio:init', (_ev, { width, height, x, y }) => {
    try {
      if (width && height) {
        studio.viewportBounds = {
          x: Math.max(0, Math.round(x || 0)),
          y: Math.max(0, Math.round(y || 44)),
          width: Math.max(320, Math.round(width)),
          height: Math.max(240, Math.round(height)),
        };
        const scale = Math.min(1, 1280 / Math.max(1, width), 760 / Math.max(1, height));
        studio.width = Math.max(320, Math.round(width * scale));
        studio.height = Math.max(240, Math.round(height * scale));
        studio.pendingResize = null;
      }
      studio.initEngine(studio.backend);
      studio.start();
      return studio.getState();
    } catch (err) {
      console.error('[Filament Studio] init error:', err);
      throw err;
    }
  });
  ipcMain.handle('studio:update-settings', (_ev, patch) => studio.updateSettings(patch));
  ipcMain.on('studio:update-camera', (_ev, patch) => Object.assign(studio.cameraOrbit, patch));
  ipcMain.on('studio:frame-ack', () => studio.onFrameAck());
  ipcMain.on('studio:resize', (_ev, { width, height, x, y }) => studio.requestResize(width, height, x, y));
  ipcMain.handle('studio:compile-mat', (_ev, src) => studio.compileAndHotReloadMaterial(src));
  ipcMain.handle('studio:load-model', () => studio.loadModelDialog());
  ipcMain.handle('studio:save-snapshot', () => studio.saveSnapshot());

  const screenshotArg = process.argv.find((a) => a.startsWith('--screenshot='));
  if (screenshotArg) {
    const outPath = screenshotArg.slice('--screenshot='.length);
    ipcMain.once('studio:verify-ready', async (_ev, info) => {
      try {
        await new Promise((r) => setTimeout(r, 1500));
        if (!win.isDestroyed()) {
          const img = await win.webContents.capturePage();
          fs.writeFileSync(outPath, img.toPNG());
          console.log(`[Filament Studio Verify] Saved screenshot to ${outPath}`, JSON.stringify(info));
        }
      } catch (err) {
        console.error('[Filament Studio Verify] Failed:', err);
        process.exitCode = 1;
      } finally {
        studio.destroyEngine();
        app.exit(process.exitCode || 0);
      }
    });
  }

  win.webContents.on('console-message', (ev) => {
    if (ev.level === 'error' || ev.level === 'warning') {
      console.error(`[Renderer:${ev.lineNumber}] ${ev.message}`);
    }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  win.on('closed', () => {
    studio.destroyEngine();
    app.quit();
  });
});

app.on('window-all-closed', () => app.quit());
