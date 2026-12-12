/**
 * Filament Buffer Builder
 *
 * Provides utilities for creating and managing vertex and index buffers.
 *
 * @module filament-buffer-builder
 */

export type AttributeType =
  | 'float'
  | 'float2'
  | 'float3'
  | 'float4'
  | 'byte'
  | 'byte2'
  | 'byte3'
  | 'byte4'
  | 'ubyte'
  | 'ubyte2'
  | 'ubyte3'
  | 'ubyte4'
  | 'short'
  | 'short2'
  | 'short3'
  | 'short4'
  | 'ushort'
  | 'ushort2'
  | 'ushort3'
  | 'ushort4'
  | 'int'
  | 'uint'
  | 'half'
  | 'half2'
  | 'half3'
  | 'half4';

export type StandardAttribute =
  | 'position'
  | 'tangents'
  | 'normal'
  | 'color'
  | 'uv'
  | 'uv0'
  | 'uv1'
  | 'bone_indices'
  | 'bone_weights'
  | 'custom0'
  | 'custom1'
  | 'custom2'
  | 'custom3';

export type NumericTypedArray =
  | Float32Array
  | Float64Array
  | Int8Array
  | Uint8Array
  | Uint8ClampedArray
  | Int16Array
  | Uint16Array
  | Int32Array
  | Uint32Array;

export interface VertexAttribute {
  attribute: StandardAttribute;
  type: AttributeType;
  normalized?: boolean;
  offset?: number;
  stride?: number;
}

export interface VertexBufferConfig {
  vertexCount: number;
  attributes: VertexAttribute[];
}

export interface IndexBufferConfig {
  indexCount: number;
  indexType?: 'uint16' | 'uint32';
}

export interface GeometryData {
  vertices: Float32Array | Record<string, NumericTypedArray>;
  indices: Uint16Array | Uint32Array;
  vertexCount: number;
  indexCount: number;
  attributes: VertexAttribute[];
}

export class BufferBuilder {
  static vertexBuffer(vertexCount: number, attributes: VertexAttribute[]): VertexBufferConfig {
    return { vertexCount, attributes };
  }

  static indexBuffer(indexCount: number, indexType: 'uint16' | 'uint32' = 'uint16'): IndexBufferConfig {
    return { indexCount, indexType };
  }

  static calculateStride(attributes: VertexAttribute[]): number {
    let stride = 0;
    for (const attr of attributes) {
      stride += this.getAttributeSize(attr.type);
    }
    return stride;
  }

  static getAttributeSize(type: AttributeType): number {
    const sizes: Record<AttributeType, number> = {
      float: 4,
      float2: 8,
      float3: 12,
      float4: 16,
      byte: 1,
      byte2: 2,
      byte3: 3,
      byte4: 4,
      ubyte: 1,
      ubyte2: 2,
      ubyte3: 3,
      ubyte4: 4,
      short: 2,
      short2: 4,
      short3: 6,
      short4: 8,
      ushort: 2,
      ushort2: 4,
      ushort3: 6,
      ushort4: 8,
      int: 4,
      uint: 4,
      half: 2,
      half2: 4,
      half3: 6,
      half4: 8
    };
    return sizes[type] || 0;
  }

  static getComponentCount(type: AttributeType): number {
    if (type.endsWith('4')) return 4;
    if (type.endsWith('3')) return 3;
    if (type.endsWith('2')) return 2;
    return 1;
  }

  /**
   * Interleave separate vertex attribute arrays into a Uint8Array (TypedArray view
   * directly compatible with FilamentVertexBuffer.setBufferAt and createVertexBuffer).
   */
  static interleave(
    vertexCount: number,
    attributes: VertexAttribute[],
    data: Record<string, NumericTypedArray>
  ): Uint8Array {
    if (vertexCount <= 0) {
      throw new RangeError('vertexCount must be > 0');
    }

    const stride = this.calculateStride(attributes);
    const buffer = new ArrayBuffer(vertexCount * stride);
    const view = new DataView(buffer);

    for (const attr of attributes) {
      const attrData = data[attr.attribute];
      if (!attrData) {
        throw new Error(`Missing data for attribute: ${attr.attribute}`);
      }
      const required = vertexCount * this.getComponentCount(attr.type);
      if (attrData.length < required) {
        throw new RangeError(
          `Attribute '${attr.attribute}' length (${attrData.length}) is smaller than required (${required})`
        );
      }
    }

    let offset = 0;
    for (let i = 0; i < vertexCount; i++) {
      let attrOffset = 0;
      for (const attr of attributes) {
        const attrData = data[attr.attribute];
        const componentCount = this.getComponentCount(attr.type);
        const srcIndex = i * componentCount;

        if (attr.type.startsWith('float')) {
          for (let j = 0; j < componentCount; j++) {
            view.setFloat32(offset + attrOffset + j * 4, attrData[srcIndex + j], true);
          }
        } else if (attr.type.startsWith('ubyte')) {
          for (let j = 0; j < componentCount; j++) {
            view.setUint8(offset + attrOffset + j, attrData[srcIndex + j]);
          }
        } else if (attr.type.startsWith('byte')) {
          for (let j = 0; j < componentCount; j++) {
            view.setInt8(offset + attrOffset + j, attrData[srcIndex + j]);
          }
        } else if (attr.type.startsWith('ushort') || attr.type.startsWith('half')) {
          for (let j = 0; j < componentCount; j++) {
            view.setUint16(offset + attrOffset + j * 2, attrData[srcIndex + j], true);
          }
        } else if (attr.type.startsWith('short')) {
          for (let j = 0; j < componentCount; j++) {
            view.setInt16(offset + attrOffset + j * 2, attrData[srcIndex + j], true);
          }
        } else if (attr.type === 'uint') {
          view.setUint32(offset + attrOffset, attrData[srcIndex], true);
        } else if (attr.type === 'int') {
          view.setInt32(offset + attrOffset, attrData[srcIndex], true);
        }

        attrOffset += this.getAttributeSize(attr.type);
      }
      offset += stride;
    }

    return new Uint8Array(buffer);
  }

  static createGeometry(data: GeometryData): GeometryData {
    return data;
  }

  static validateGeometry(geometry: GeometryData): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!geometry || typeof geometry !== 'object') {
      return { valid: false, errors: ['Geometry object is required'] };
    }

    if (geometry.vertexCount <= 0) {
      errors.push('Vertex count must be greater than 0');
    }

    if (geometry.indexCount <= 0) {
      errors.push('Index count must be greater than 0');
    }

    if (!geometry.indices || geometry.indices.length !== geometry.indexCount) {
      errors.push(
        `Index array length (${geometry.indices?.length ?? 0}) does not match indexCount (${geometry.indexCount})`
      );
    }

    if (!geometry.vertices) {
      errors.push('Vertices data is required');
    } else if (geometry.vertices instanceof Float32Array) {
      const expectedBytes = geometry.vertexCount * this.calculateStride(geometry.attributes);
      if (geometry.vertices.byteLength !== expectedBytes) {
        errors.push(
          `Interleaved vertex byteLength (${geometry.vertices.byteLength}) does not match expected (${expectedBytes})`
        );
      }
    } else if (typeof geometry.vertices === 'object') {
      for (const attr of geometry.attributes) {
        const attrData = geometry.vertices[attr.attribute];
        if (!attrData) {
          errors.push(`Missing data for attribute: ${attr.attribute}`);
          continue;
        }
        const expectedLength = geometry.vertexCount * this.getComponentCount(attr.type);
        if (attrData.length !== expectedLength) {
          errors.push(`Attribute ${attr.attribute} has incorrect length (${attrData.length}, expected ${expectedLength})`);
        }
      }
    }

    // Avoid Math.max(...indices) spread which overflows call stack on large meshes!
    if (geometry.indices && geometry.indices.length > 0) {
      let maxIndex = 0;
      for (let i = 0; i < geometry.indices.length; i++) {
        if (geometry.indices[i] > maxIndex) {
          maxIndex = geometry.indices[i];
        }
      }
      if (maxIndex >= geometry.vertexCount) {
        errors.push(`Index out of bounds: ${maxIndex} >= ${geometry.vertexCount}`);
      }
    }

    return { valid: errors.length === 0, errors };
  }
}

export class BufferPool {
  private vertexBuffers: Map<string, Electron.FilamentVertexBuffer[]> = new Map();
  private indexBuffers: Map<string, Electron.FilamentIndexBuffer[]> = new Map();
  private maxPerBucket: number;

  constructor(maxPerBucket = 64) {
    this.maxPerBucket = maxPerBucket;
  }

  acquireVertexBuffer(engine: Electron.FilamentEngine, config: VertexBufferConfig): Electron.FilamentVertexBuffer {
    const key = this.getVertexBufferKey(config);
    const pool = this.vertexBuffers.get(key);
    if (pool && pool.length > 0) {
      return pool.pop()!;
    }
    return engine.createVertexBuffer(config);
  }

  releaseVertexBuffer(buffer: Electron.FilamentVertexBuffer, config: VertexBufferConfig): void {
    const key = this.getVertexBufferKey(config);
    const pool = this.vertexBuffers.get(key) || [];
    if (pool.includes(buffer)) {
      return;
    }
    if (pool.length >= this.maxPerBucket) {
      buffer.destroy?.();
      return;
    }
    pool.push(buffer);
    this.vertexBuffers.set(key, pool);
  }

  acquireIndexBuffer(engine: Electron.FilamentEngine, config: IndexBufferConfig): Electron.FilamentIndexBuffer {
    const key = this.getIndexBufferKey(config);
    const pool = this.indexBuffers.get(key);
    if (pool && pool.length > 0) {
      return pool.pop()!;
    }
    return engine.createIndexBuffer(config);
  }

  releaseIndexBuffer(buffer: Electron.FilamentIndexBuffer, config: IndexBufferConfig): void {
    const key = this.getIndexBufferKey(config);
    const pool = this.indexBuffers.get(key) || [];
    if (pool.includes(buffer)) {
      return;
    }
    if (pool.length >= this.maxPerBucket) {
      buffer.destroy?.();
      return;
    }
    pool.push(buffer);
    this.indexBuffers.set(key, pool);
  }

  clear(): void {
    for (const pool of this.vertexBuffers.values()) {
      for (const vb of pool) {
        vb.destroy?.();
      }
    }
    for (const pool of this.indexBuffers.values()) {
      for (const ib of pool) {
        ib.destroy?.();
      }
    }
    this.vertexBuffers.clear();
    this.indexBuffers.clear();
  }

  getStats(): {
    vertexBufferTypes: number;
    vertexBufferCount: number;
    indexBufferTypes: number;
    indexBufferCount: number;
  } {
    let vertexBufferCount = 0;
    for (const pool of this.vertexBuffers.values()) {
      vertexBufferCount += pool.length;
    }

    let indexBufferCount = 0;
    for (const pool of this.indexBuffers.values()) {
      indexBufferCount += pool.length;
    }

    return {
      vertexBufferTypes: this.vertexBuffers.size,
      vertexBufferCount,
      indexBufferTypes: this.indexBuffers.size,
      indexBufferCount
    };
  }

  private getVertexBufferKey(config: VertexBufferConfig): string {
    return `${config.vertexCount}-${JSON.stringify(config.attributes)}`;
  }

  private getIndexBufferKey(config: IndexBufferConfig): string {
    return `${config.indexCount}-${config.indexType || 'uint16'}`;
  }
}

export const Buffers = {
  positionOnly: (vertexCount: number): VertexBufferConfig =>
    BufferBuilder.vertexBuffer(vertexCount, [{ attribute: 'position', type: 'float3' }]),

  positionNormal: (vertexCount: number): VertexBufferConfig =>
    BufferBuilder.vertexBuffer(vertexCount, [
      { attribute: 'position', type: 'float3' },
      { attribute: 'tangents', type: 'float4' }
    ]),

  positionUV: (vertexCount: number): VertexBufferConfig =>
    BufferBuilder.vertexBuffer(vertexCount, [
      { attribute: 'position', type: 'float3' },
      { attribute: 'uv0', type: 'float2' }
    ]),

  positionNormalUV: (vertexCount: number): VertexBufferConfig =>
    BufferBuilder.vertexBuffer(vertexCount, [
      { attribute: 'position', type: 'float3' },
      { attribute: 'tangents', type: 'float4' },
      { attribute: 'uv0', type: 'float2' }
    ]),

  positionColor: (vertexCount: number): VertexBufferConfig =>
    BufferBuilder.vertexBuffer(vertexCount, [
      { attribute: 'position', type: 'float3' },
      { attribute: 'color', type: 'ubyte4', normalized: true }
    ])
};
