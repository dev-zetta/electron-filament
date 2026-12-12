/**
 * Filament integration for Electron
 *
 * This module provides access to Google's Filament rendering engine,
 * enabling high-quality 3D graphics in Electron applications.
 *
 * @module filament
 */

import * as bufferBuilder from '@electron/internal/browser/api/filament-buffer-builder';
import * as entity from '@electron/internal/browser/api/filament-entity';
import * as geometry from '@electron/internal/browser/api/filament-geometry';
import * as materialBuilder from '@electron/internal/browser/api/filament-material-builder';
import * as utils from '@electron/internal/browser/api/filament-utils';

import { EventEmitter } from 'events';

interface FilamentBinding {
  FilamentEngine: new (options: Electron.FilamentEngineOptions) => Electron.FilamentEngine;
}

let cachedBinding: FilamentBinding | null = null;

function getBinding(): FilamentBinding {
  if (cachedBinding) {
    return cachedBinding;
  }
  const binding = process._linkedBinding('electron_browser_filament') as FilamentBinding;
  if (!binding || typeof binding.FilamentEngine !== 'function') {
    throw new Error('Filament native binding (electron_browser_filament) is not available');
  }
  cachedBinding = binding;
  return binding;
}

/**
 * Filament Engine wrapper
 *
 * Wraps the native Filament engine and provides a JavaScript-friendly API.
 */
class FilamentEngine extends EventEmitter {
  private _engine: Electron.FilamentEngine;
  private _destroyed = false;

  constructor(options: Electron.FilamentEngineOptions = {}) {
    super();

    const validBackends = ['default', 'opengl', 'vulkan', 'metal', 'noop'];
    if (options.backend && !validBackends.includes(options.backend)) {
      throw new Error(`Invalid backend: ${options.backend}. Must be one of: ${validBackends.join(', ')}`);
    }

    if (
      options.featureLevel !== undefined &&
      (!Number.isInteger(options.featureLevel) || options.featureLevel < 0 || options.featureLevel > 3)
    ) {
      throw new Error('Feature level must be between 0 and 3');
    }

    const { FilamentEngine: NativeFilamentEngine } = getBinding();
    this._engine = new NativeFilamentEngine(options);
    if (!this._engine) {
      throw new Error('Failed to create Filament engine');
    }
  }

  createRenderer(): Electron.FilamentRenderer {
    this._checkDestroyed();
    const renderer = this._engine.createRenderer();
    if (!renderer) throw new Error('Failed to create renderer');
    return renderer;
  }

  createScene(): Electron.FilamentScene {
    this._checkDestroyed();
    const scene = this._engine.createScene();
    if (!scene) throw new Error('Failed to create scene');
    return scene;
  }

  createView(): Electron.FilamentView {
    this._checkDestroyed();
    const view = this._engine.createView();
    if (!view) throw new Error('Failed to create view');
    return view;
  }

  createCamera(): Electron.FilamentCamera {
    this._checkDestroyed();
    const camera = this._engine.createCamera();
    if (!camera) throw new Error('Failed to create camera');
    return camera;
  }

  createSwapChain(window: Electron.BaseWindow): Electron.FilamentSwapChain {
    this._checkDestroyed();
    if (!window || typeof window !== 'object') {
      throw new Error('Invalid window: must be a BrowserWindow or BaseWindow instance');
    }
    const swapChain = this._engine.createSwapChain(window);
    if (!swapChain) throw new Error('Failed to create swap chain');
    return swapChain;
  }

  createChildWindowSwapChain(
    window: Electron.BaseWindow,
    bounds: Electron.FilamentChildWindowBounds
  ): Electron.FilamentSwapChain {
    this._checkDestroyed();
    if (!window || typeof window !== 'object') {
      throw new Error('Invalid window: must be a BrowserWindow or BaseWindow instance');
    }
    if (!bounds || typeof bounds !== 'object') {
      throw new Error('Invalid bounds: must provide { x?, y?, width, height }');
    }
    const swapChain = this._engine.createChildWindowSwapChain(window, bounds);
    if (!swapChain) throw new Error('Failed to create child window swap chain');
    return swapChain;
  }

  createMaterial(packageData: ArrayBuffer | ArrayBufferView): Electron.FilamentMaterial {
    this._checkDestroyed();
    if (!packageData || (!(packageData instanceof ArrayBuffer) && !ArrayBuffer.isView(packageData))) {
      throw new Error('Invalid package data: must be an ArrayBuffer, TypedArray, or Buffer');
    }
    const material = this._engine.createMaterial(packageData);
    if (!material) throw new Error('Failed to create material');
    return material;
  }

  createVertexBuffer(options: Electron.FilamentVertexBufferOptions): Electron.FilamentVertexBuffer {
    this._checkDestroyed();
    const vb = this._engine.createVertexBuffer(options);
    if (!vb) throw new Error('Failed to create vertex buffer');
    return vb;
  }

  createIndexBuffer(options: Electron.FilamentIndexBufferOptions): Electron.FilamentIndexBuffer {
    this._checkDestroyed();
    const ib = this._engine.createIndexBuffer(options);
    if (!ib) throw new Error('Failed to create index buffer');
    return ib;
  }

  getDefaultMaterial(): Electron.FilamentMaterial {
    this._checkDestroyed();
    return this._engine.getDefaultMaterial();
  }

  getTransformManager(): Electron.FilamentTransformManager {
    this._checkDestroyed();
    return this._engine.getTransformManager();
  }

  createEntity(): number {
    this._checkDestroyed();
    return this._engine.createEntity();
  }

  destroyEntity(entityId: number): void {
    this._checkDestroyed();
    this._engine.destroyEntity(entityId);
  }

  buildRenderable(options: Electron.FilamentRenderableOptions): number {
    this._checkDestroyed();
    return this._engine.buildRenderable(options);
  }

  createHeadlessSwapChain(width: number, height: number): Electron.FilamentSwapChain {
    this._checkDestroyed();
    return this._engine.createHeadlessSwapChain(width, height);
  }

  createRenderSurface(width: number, height: number): Electron.FilamentRenderSurface {
    this._checkDestroyed();
    const surface = this._engine.createRenderSurface(width, height);
    if (!surface) throw new Error('Failed to create render surface');
    return surface;
  }

  createLight(options: Electron.FilamentLightOptions): number {
    this._checkDestroyed();
    return this._engine.createLight(options);
  }

  createTexture(options: Electron.FilamentTextureOptions): Electron.FilamentTexture {
    this._checkDestroyed();
    return this._engine.createTexture(options);
  }

  setIndirectLight(shData: Float32Array | number[], intensity?: number): void {
    this._checkDestroyed();
    // Pass TypedArray or Array directly without copying via Array.from, and use ?? so 0 is respected.
    this._engine.setIndirectLight(shData, intensity ?? 30000);
  }

  setSkybox(r: number, g: number, b: number, a = 1.0): void {
    this._checkDestroyed();
    this._engine.setSkybox(r, g, b, a);
  }

  flush(): void {
    this._checkDestroyed();
    this._engine.flush();
  }

  flushAndWait(): void {
    this._checkDestroyed();
    this._engine.flushAndWait();
  }

  pumpMessageQueues(): void {
    this._checkDestroyed();
    this._engine.pumpMessageQueues();
  }

  destroy(): void {
    if (!this._destroyed) {
      this._engine.destroy();
      this._destroyed = true;
      this.emit('destroyed');
    }
  }

  get isDestroyed(): boolean {
    return this._destroyed || this._engine.isDestroyed;
  }

  private _checkDestroyed(): void {
    if (this.isDestroyed) {
      throw new Error('Engine has been destroyed');
    }
  }
}

const filament = {
  createEngine(options?: Electron.FilamentEngineOptions): FilamentEngine {
    return new FilamentEngine(options);
  },
  FilamentEngine,
  geometry,
  utils,
  entity,
  materialBuilder,
  bufferBuilder
};

export default filament;
