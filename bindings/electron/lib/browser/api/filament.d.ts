// Type definitions for Filament integration in Electron

declare namespace Electron {
  interface FilamentEngineOptions {
    backend?: 'default' | 'opengl' | 'vulkan' | 'metal' | 'noop';
    featureLevel?: 0 | 1 | 2 | 3;
    enableValidation?: boolean;
  }

  interface FilamentVertexAttributeDescriptor {
    name?: string;
    attribute?: string;
    type: string;
    bufferIndex?: number;
    offset?: number;
    stride?: number;
    normalized?: boolean;
  }

  interface FilamentVertexBufferOptions {
    vertexCount: number;
    bufferCount?: number;
    attributes: FilamentVertexAttributeDescriptor[];
    data?: ArrayBuffer | ArrayBufferView;
  }

  interface FilamentIndexBufferOptions {
    indexCount: number;
    indexType?: 'uint16' | 'uint32';
    type?: 'uint16' | 'uint32';
    data?: ArrayBuffer | ArrayBufferView;
  }

  interface FilamentRenderableOptions {
    entity?: number;
    vertexBuffer: FilamentVertexBuffer;
    indexBuffer: FilamentIndexBuffer;
    materialInstance?: FilamentMaterialInstance | FilamentMaterial;
    indexCount: number;
    boundingBox?: [number, number, number, number, number, number];
    culling?: boolean;
    castShadows?: boolean;
    receiveShadows?: boolean;
  }

  interface FilamentLightOptions {
    type?: 'directional' | 'sun' | 'point' | 'spot';
    color?: [number, number, number] | number[];
    intensity?: number;
    direction?: [number, number, number] | number[];
    position?: [number, number, number] | number[];
    castShadows?: boolean;
    sunAngularRadius?: number;
    falloff?: number;
  }

  interface FilamentTextureOptions {
    width: number;
    height: number;
    levels?: number;
    format?: 'RGBA8' | 'SRGB8_A8' | 'RGB8' | 'R11F_G11F_B10F' | 'RGBA16F' | 'RGBA32F';
    sampler?: '2d' | 'cubemap';
    data?: ArrayBuffer | ArrayBufferView;
  }

  interface FilamentChildWindowBounds {
    x?: number;
    y?: number;
    width: number;
    height: number;
  }

  interface FilamentEngine {
    createRenderer(): FilamentRenderer;
    createScene(): FilamentScene;
    createView(): FilamentView;
    createCamera(): FilamentCamera;
    createSwapChain(window: BaseWindow): FilamentSwapChain;
    createChildWindowSwapChain(window: BaseWindow, bounds: FilamentChildWindowBounds): FilamentSwapChain;
    createMaterial(packageData: ArrayBuffer | ArrayBufferView): FilamentMaterial;
    createVertexBuffer(options: FilamentVertexBufferOptions): FilamentVertexBuffer;
    createIndexBuffer(options: FilamentIndexBufferOptions): FilamentIndexBuffer;
    getDefaultMaterial(): FilamentMaterial;
    getTransformManager(): FilamentTransformManager;
    createEntity(): number;
    destroyEntity(entityId: number): void;
    buildRenderable(options: FilamentRenderableOptions): number;
    createHeadlessSwapChain(width: number, height: number): FilamentSwapChain;
    createRenderSurface(width: number, height: number): FilamentRenderSurface;
    createLight(options: FilamentLightOptions): number;
    createTexture(options: FilamentTextureOptions): FilamentTexture;
    setIndirectLight(shData: Float32Array | number[], intensity?: number): void;
    setSkybox(r: number, g: number, b: number, a?: number): void;
    flush(): void;
    flushAndWait(): void;
    pumpMessageQueues(): void;
    destroy(): void;
    readonly isDestroyed: boolean;
  }

  interface FilamentRenderer {
    beginFrame(swapChain: FilamentSwapChain, vsyncTimeNs?: number): boolean;
    render(view: FilamentView): void;
    endFrame(): void;
    setClearOptions(clear: boolean, r: number, g: number, b: number, a: number): void;
    renderStandaloneView(view: FilamentView): void;
    readPixels(
      x: number,
      y: number,
      width: number,
      height: number,
      callback: (data: Uint8ClampedArray, width: number, height: number) => void,
      targetBuffer?: ArrayBuffer | ArrayBufferView
    ): void;
    readPixelsFromRenderTarget(
      surface: FilamentRenderSurface,
      x: number,
      y: number,
      width: number,
      height: number,
      callback: (data: Uint8ClampedArray, width: number, height: number) => void,
      targetBuffer?: ArrayBuffer | ArrayBufferView
    ): void;
    destroy(): void;
  }

  interface FilamentScene {
    addEntity(entityId: number): void;
    removeEntity(entityId: number): void;
    setSkybox(): void;
    setIndirectLight(): void;
    destroy(): void;
  }

  interface FilamentView {
    setScene(scene: FilamentScene | null): void;
    setCamera(camera: FilamentCamera | null): void;
    setViewport(x: number, y: number, width: number, height: number): void;
    setPostProcessingEnabled(enabled: boolean): void;
    setRenderTarget(surface: FilamentRenderSurface | null): void;
    destroy(): void;
  }

  interface FilamentCamera {
    setProjection(fov: number, aspect: number, near: number, far: number): void;
    setProjectionOrtho(left: number, right: number, bottom: number, top: number, near: number, far: number): void;
    lookAt(
      eye: [number, number, number] | Float32Array | Float64Array,
      center: [number, number, number] | Float32Array | Float64Array,
      up: [number, number, number] | Float32Array | Float64Array
    ): void;
    setExposure(aperture: number, shutterSpeed: number, sensitivity: number): void;
    destroy(): void;
  }

  interface FilamentSwapChain {
    setBounds(x: number, y: number, width: number, height: number): void;
    setVisible(visible: boolean): void;
    destroy(): void;
  }

  interface FilamentRenderSurface {
    readonly width: number;
    readonly height: number;
    resize(width: number, height: number): void;
    getSwapChain(): FilamentSwapChain | null;
    markFrameReady(): void;
    destroy(): void;
  }

  interface FilamentMaterial {
    createInstance(): FilamentMaterialInstance;
    getDefaultInstance(): FilamentMaterialInstance;
    getName(): string;
    destroy(): void;
  }

  interface FilamentMaterialInstance {
    setFloatParameter(name: string, value: number): void;
    setFloat3Parameter(name: string, value: [number, number, number] | Float32Array | number[]): void;
    setFloat4Parameter(name: string, value: [number, number, number, number] | Float32Array | number[]): void;
    setIntParameter(name: string, value: number): void;
    setColor(name: string, rgba: number[] | Float32Array): void;
    setTextureParameter(name: string, texture: FilamentTexture): void;
    destroy(): void;
  }

  interface FilamentTexture {
    destroy(): void;
  }

  interface FilamentVertexBuffer {
    setBufferAt(bufferIndex: number, data: ArrayBuffer | ArrayBufferView): void;
    destroy(): void;
  }

  interface FilamentIndexBuffer {
    setBuffer(data: ArrayBuffer | ArrayBufferView): void;
    destroy(): void;
  }

  interface FilamentTransformManager {
    create(entity: number): void;
    setPosition(entity: number, x: number, y: number, z: number): void;
    setRotation(entity: number, x: number, y: number, z: number): void;
    setScale(entity: number, x: number, y: number, z: number): void;
    setTransform(entity: number, matrix: Float32Array | Float64Array | number[]): void;
    openLocalTransformTransaction(): void;
    commitLocalTransformTransaction(): void;
  }

  interface Filament {
    createEngine(options?: FilamentEngineOptions): FilamentEngine;
  }

  const filament: Filament;
}
