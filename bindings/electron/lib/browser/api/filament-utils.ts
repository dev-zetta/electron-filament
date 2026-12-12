/**
 * Filament Utility Functions
 *
 * Helper utilities for common Filament operations like matrix math,
 * color conversions, and resource management.
 *
 * @module filament-utils
 */

export type Mat4 = Float32Array;
export type Vec3 = [number, number, number];
export type Vec4 = [number, number, number, number];

export interface RGBColor {
  r: number;
  g: number;
  b: number;
}

export interface RGBAColor extends RGBColor {
  a: number;
}

export function mat4Identity(): Mat4 {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

export function mat4Translation(x: number, y: number, z: number): Mat4 {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
}

export function mat4RotationX(angle: number): Mat4 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
}

export function mat4RotationY(angle: number): Mat4 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
}

export function mat4RotationZ(angle: number): Mat4 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

export function mat4Scale(x: number, y: number, z: number): Mat4 {
  return new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
}

export function mat4Multiply(a: Mat4, b: Mat4, out?: Mat4): Mat4 {
  const result = out ?? new Float32Array(16);
  const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
  const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
  const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
  const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

  for (let col = 0; col < 4; col++) {
    const base = col * 4;
    const b0 = b[base];
    const b1 = b[base + 1];
    const b2 = b[base + 2];
    const b3 = b[base + 3];
    result[base] = a00 * b0 + a10 * b1 + a20 * b2 + a30 * b3;
    result[base + 1] = a01 * b0 + a11 * b1 + a21 * b2 + a31 * b3;
    result[base + 2] = a02 * b0 + a12 * b1 + a22 * b2 + a32 * b3;
    result[base + 3] = a03 * b0 + a13 * b1 + a23 * b2 + a33 * b3;
  }

  return result;
}

export function degToRad(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function radToDeg(radians: number): number {
  return (radians * 180) / Math.PI;
}

export function vec3Normalize(v: Vec3): Vec3 {
  const length = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
  if (length === 0) return [0, 0, 0];
  return [v[0] / length, v[1] / length, v[2] / length];
}

export function vec3Cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export function vec3Dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function vec3Subtract(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function vec3Add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function vec3Scale(v: Vec3, s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

/**
 * Convert sRGB color ({ r, g, b } in 0..255 or [r, g, b] in 0..1 or 0..255) to linear RGB (0..1).
 */
export function rgbToLinear(color: RGBColor | Vec3): Vec3 {
  let r: number;
  let g: number;
  let b: number;
  if (Array.isArray(color)) {
    const scale = color[0] > 1 || color[1] > 1 || color[2] > 1 ? 255 : 1;
    r = clamp(color[0] / scale, 0, 1);
    g = clamp(color[1] / scale, 0, 1);
    b = clamp(color[2] / scale, 0, 1);
  } else {
    r = clamp(color.r / 255, 0, 1);
    g = clamp(color.g / 255, 0, 1);
    b = clamp(color.b / 255, 0, 1);
  }
  return [Math.pow(r, 2.2), Math.pow(g, 2.2), Math.pow(b, 2.2)];
}

export function linearToRgb(color: Vec3): RGBColor {
  return {
    r: Math.round(Math.pow(clamp(color[0], 0, 1), 1 / 2.2) * 255),
    g: Math.round(Math.pow(clamp(color[1], 0, 1), 1 / 2.2) * 255),
    b: Math.round(Math.pow(clamp(color[2], 0, 1), 1 / 2.2) * 255)
  };
}

export function hexToRgb(hex: string): RGBColor {
  let clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
  }
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    throw new Error(`Invalid hex color: '${hex}'`);
  }
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
}

export function rgbToHex(color: RGBColor): string {
  const r = clamp(Math.round(color.r), 0, 255).toString(16).padStart(2, '0');
  const g = clamp(Math.round(color.g), 0, 255).toString(16).padStart(2, '0');
  const b = clamp(Math.round(color.b), 0, 255).toString(16).padStart(2, '0');
  return `#${r}${g}${b}`.toUpperCase();
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) {
    return x < edge0 ? 0 : 1;
  }
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function calculateFPS(deltaTime: number): number {
  return deltaTime > 0 ? 1 / deltaTime : 0;
}

/**
 * O(1) circular ring-buffer FPS counter (no per-frame Array.shift() allocations).
 */
export class FPSCounter {
  private samples: Float64Array;
  private maxSamples: number;
  private count = 0;
  private writeIndex = 0;
  private runningSum = 0;

  constructor(maxSamples = 60) {
    this.maxSamples = Math.max(1, Math.floor(maxSamples));
    this.samples = new Float64Array(this.maxSamples);
  }

  update(deltaTime: number): void {
    if (this.count === this.maxSamples) {
      this.runningSum -= this.samples[this.writeIndex];
    } else {
      this.count++;
    }
    this.samples[this.writeIndex] = deltaTime;
    this.runningSum += deltaTime;
    this.writeIndex = (this.writeIndex + 1) % this.maxSamples;
  }

  getFPS(): number {
    if (this.count === 0 || this.runningSum <= 0) return 0;
    return this.count / this.runningSum;
  }

  getFrameTime(): number {
    if (this.count === 0) return 0;
    return (this.runningSum / this.count) * 1000;
  }

  reset(): void {
    this.count = 0;
    this.writeIndex = 0;
    this.runningSum = 0;
  }
}

export class Timer {
  private startTime = 0;
  private running = false;

  start(): void {
    this.startTime = performance.now();
    this.running = true;
  }

  stop(): number {
    if (!this.running) return 0;
    const elapsed = performance.now() - this.startTime;
    this.running = false;
    return elapsed;
  }

  getElapsed(): number {
    if (!this.running) return 0;
    return performance.now() - this.startTime;
  }

  isRunning(): boolean {
    return this.running;
  }
}

export class ResourcePool<T> {
  private available: T[] = [];
  private inUse: Set<T> = new Set();
  private factory: () => T;
  private reset?: (item: T) => void;
  private dispose?: (item: T) => void;

  constructor(factory: () => T, reset?: (item: T) => void, dispose?: (item: T) => void) {
    this.factory = factory;
    this.reset = reset;
    this.dispose = dispose;
  }

  acquire(): T {
    const item = this.available.length > 0 ? this.available.pop()! : this.factory();
    this.inUse.add(item);
    return item;
  }

  release(item: T): void {
    if (!this.inUse.has(item)) {
      throw new Error('Item not in use');
    }
    this.inUse.delete(item);
    this.reset?.(item);
    this.available.push(item);
  }

  getAvailableCount(): number {
    return this.available.length;
  }

  getInUseCount(): number {
    return this.inUse.size;
  }

  clear(): void {
    if (this.dispose) {
      for (const item of this.available) this.dispose(item);
      for (const item of this.inUse) this.dispose(item);
    }
    this.available = [];
    this.inUse.clear();
  }
}

export class ResourceLoader {
  private pending: Map<string, Promise<unknown>> = new Map();
  private loaded: Map<string, unknown> = new Map();
  private totalCount = 0;
  private loadedCount = 0;
  private failedCount = 0;

  async load<T>(url: string, loader: (url: string) => Promise<T>): Promise<T> {
    if (this.loaded.has(url)) {
      return this.loaded.get(url) as T;
    }

    if (this.pending.has(url)) {
      return this.pending.get(url) as Promise<T>;
    }

    this.totalCount++;
    const promise = loader(url)
      .then((resource) => {
        this.loaded.set(url, resource);
        this.pending.delete(url);
        this.loadedCount++;
        return resource;
      })
      .catch((error) => {
        this.pending.delete(url);
        this.failedCount++;
        throw error;
      });

    this.pending.set(url, promise);
    return promise;
  }

  getProgress(): number {
    return this.totalCount > 0 ? (this.loadedCount + this.failedCount) / this.totalCount : 0;
  }

  getFailedCount(): number {
    return this.failedCount;
  }

  isComplete(): boolean {
    return this.pending.size === 0 && this.totalCount > 0 && this.failedCount === 0;
  }

  get<T>(url: string): T | undefined {
    return this.loaded.get(url) as T | undefined;
  }

  clear(): void {
    this.loaded.clear();
    this.pending.clear();
    this.totalCount = 0;
    this.loadedCount = 0;
    this.failedCount = 0;
  }
}
