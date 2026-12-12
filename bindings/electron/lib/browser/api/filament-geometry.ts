/**
 * Filament Geometry Builders
 *
 * Helper utilities for creating common geometry primitives and managing
 * vertex/index buffers.
 *
 * @module filament-geometry
 */

/**
 * Vertex attribute descriptor
 */
export interface VertexAttribute {
  /** Attribute name (e.g., 'position', 'normal', 'uv0') */
  name: string;
  /** Data type */
  type: 'float' | 'float2' | 'float3' | 'float4' | 'byte4' | 'ubyte4' | 'short2' | 'short4';
  /** Normalized (for integer types) */
  normalized?: boolean;
}

/**
 * Geometry data structure
 */
export interface GeometryData {
  /** Vertex data as Float32Array */
  vertices: Float32Array;
  /** Index data as Uint16Array or Uint32Array */
  indices: Uint16Array | Uint32Array;
  /** Vertex count */
  vertexCount: number;
  /** Index count */
  indexCount: number;
  /** Vertex attributes */
  attributes: VertexAttribute[];
}

function createIndexArray(indexCount: number, vertexCount: number): Uint16Array | Uint32Array {
  return vertexCount > 65535 ? new Uint32Array(indexCount) : new Uint16Array(indexCount);
}

/**
 * Create a cube geometry
 */
export function createCube(size = 1.0): GeometryData {
  const s = size / 2;

  // 24 vertices (4 per face, 6 faces): position (3) + normal (3) + uv0 (2) = 8 floats
  const vertices = new Float32Array([
    // Front face (z = s)
    -s, -s, s, 0, 0, 1, 0, 0,
    s, -s, s, 0, 0, 1, 1, 0,
    s, s, s, 0, 0, 1, 1, 1,
    -s, s, s, 0, 0, 1, 0, 1,

    // Back face (z = -s)
    s, -s, -s, 0, 0, -1, 0, 0,
    -s, -s, -s, 0, 0, -1, 1, 0,
    -s, s, -s, 0, 0, -1, 1, 1,
    s, s, -s, 0, 0, -1, 0, 1,

    // Top face (y = s)
    -s, s, s, 0, 1, 0, 0, 0,
    s, s, s, 0, 1, 0, 1, 0,
    s, s, -s, 0, 1, 0, 1, 1,
    -s, s, -s, 0, 1, 0, 0, 1,

    // Bottom face (y = -s)
    -s, -s, -s, 0, -1, 0, 0, 0,
    s, -s, -s, 0, -1, 0, 1, 0,
    s, -s, s, 0, -1, 0, 1, 1,
    -s, -s, s, 0, -1, 0, 0, 1,

    // Right face (x = s)
    s, -s, s, 1, 0, 0, 0, 0,
    s, -s, -s, 1, 0, 0, 1, 0,
    s, s, -s, 1, 0, 0, 1, 1,
    s, s, s, 1, 0, 0, 0, 1,

    // Left face (x = -s)
    -s, -s, -s, -1, 0, 0, 0, 0,
    -s, -s, s, -1, 0, 0, 1, 0,
    -s, s, s, -1, 0, 0, 1, 1,
    -s, s, -s, -1, 0, 0, 0, 1
  ]);

  const indices = new Uint16Array([
    0, 1, 2, 0, 2, 3,
    4, 5, 6, 4, 6, 7,
    8, 9, 10, 8, 10, 11,
    12, 13, 14, 12, 14, 15,
    16, 17, 18, 16, 18, 19,
    20, 21, 22, 20, 22, 23
  ]);

  return {
    vertices,
    indices,
    vertexCount: 24,
    indexCount: 36,
    attributes: [
      { name: 'position', type: 'float3' },
      { name: 'normal', type: 'float3' },
      { name: 'uv0', type: 'float2' }
    ]
  };
}

/**
 * Create a plane geometry
 */
export function createPlane(width = 1.0, height = 1.0, widthSegments = 1, heightSegments = 1): GeometryData {
  const gridX = Math.max(1, Math.floor(widthSegments));
  const gridY = Math.max(1, Math.floor(heightSegments));

  const w = width / 2;
  const h = height / 2;
  const gridX1 = gridX + 1;
  const gridY1 = gridY + 1;

  const segmentWidth = width / gridX;
  const segmentHeight = height / gridY;

  const vertexCount = gridX1 * gridY1;
  const vertices = new Float32Array(vertexCount * 8);

  let offset = 0;
  for (let iy = 0; iy < gridY1; iy++) {
    const y = iy * segmentHeight - h;
    for (let ix = 0; ix < gridX1; ix++) {
      const x = ix * segmentWidth - w;

      vertices[offset++] = x;
      vertices[offset++] = y;
      vertices[offset++] = 0;

      vertices[offset++] = 0;
      vertices[offset++] = 0;
      vertices[offset++] = 1;

      vertices[offset++] = ix / gridX;
      vertices[offset++] = 1 - iy / gridY;
    }
  }

  const indexCount = gridX * gridY * 6;
  const indices = createIndexArray(indexCount, vertexCount);

  let idx = 0;
  for (let iy = 0; iy < gridY; iy++) {
    for (let ix = 0; ix < gridX; ix++) {
      const a = ix + gridX1 * iy;
      const b = ix + gridX1 * (iy + 1);
      const c = ix + 1 + gridX1 * (iy + 1);
      const d = ix + 1 + gridX1 * iy;

      indices[idx++] = a;
      indices[idx++] = b;
      indices[idx++] = d;

      indices[idx++] = b;
      indices[idx++] = c;
      indices[idx++] = d;
    }
  }

  return {
    vertices,
    indices,
    vertexCount,
    indexCount,
    attributes: [
      { name: 'position', type: 'float3' },
      { name: 'normal', type: 'float3' },
      { name: 'uv0', type: 'float2' }
    ]
  };
}

/**
 * Create a sphere geometry
 */
export function createSphere(radius = 1.0, widthSegments = 32, heightSegments = 16): GeometryData {
  widthSegments = Math.max(3, Math.floor(widthSegments));
  heightSegments = Math.max(2, Math.floor(heightSegments));

  const vertexCount = (widthSegments + 1) * (heightSegments + 1);
  const vertices = new Float32Array(vertexCount * 8);

  let offset = 0;
  for (let iy = 0; iy <= heightSegments; iy++) {
    const v = iy / heightSegments;
    const phi = v * Math.PI;

    for (let ix = 0; ix <= widthSegments; ix++) {
      const u = ix / widthSegments;
      const theta = u * Math.PI * 2;

      const sinPhi = Math.sin(phi);
      const cosPhi = Math.cos(phi);
      const sinTheta = Math.sin(theta);
      const cosTheta = Math.cos(theta);

      vertices[offset++] = -radius * sinPhi * cosTheta;
      vertices[offset++] = radius * cosPhi;
      vertices[offset++] = radius * sinPhi * sinTheta;

      vertices[offset++] = -sinPhi * cosTheta;
      vertices[offset++] = cosPhi;
      vertices[offset++] = sinPhi * sinTheta;

      vertices[offset++] = u;
      vertices[offset++] = 1 - v;
    }
  }

  const indexCount = widthSegments * heightSegments * 6;
  const indices = createIndexArray(indexCount, vertexCount);

  let idx = 0;
  for (let iy = 0; iy < heightSegments; iy++) {
    for (let ix = 0; ix < widthSegments; ix++) {
      const a = (widthSegments + 1) * iy + ix;
      const b = (widthSegments + 1) * (iy + 1) + ix;
      const c = (widthSegments + 1) * (iy + 1) + ix + 1;
      const d = (widthSegments + 1) * iy + ix + 1;

      indices[idx++] = a;
      indices[idx++] = b;
      indices[idx++] = d;

      indices[idx++] = b;
      indices[idx++] = c;
      indices[idx++] = d;
    }
  }

  return {
    vertices,
    indices,
    vertexCount,
    indexCount,
    attributes: [
      { name: 'position', type: 'float3' },
      { name: 'normal', type: 'float3' },
      { name: 'uv0', type: 'float2' }
    ]
  };
}

/**
 * Create a cylinder / cone geometry
 */
export function createCylinder(
  radiusTop = 1.0,
  radiusBottom = 1.0,
  height = 1.0,
  radialSegments = 32,
  heightSegments = 1
): GeometryData {
  radialSegments = Math.max(3, Math.floor(radialSegments));
  heightSegments = Math.max(1, Math.floor(heightSegments));
  if (height <= 0) {
    throw new RangeError('Cylinder height must be > 0');
  }

  const halfHeight = height / 2;
  const vertexCount = (radialSegments + 1) * (heightSegments + 1);
  const vertices = new Float32Array(vertexCount * 8);

  // v = 0 is at -halfHeight (bottom -> radiusBottom), v = 1 is at +halfHeight (top -> radiusTop)
  const slope = (radiusBottom - radiusTop) / height;
  const normalLength = Math.sqrt(1 + slope * slope);

  let offset = 0;
  for (let y = 0; y <= heightSegments; y++) {
    const v = y / heightSegments;
    const radius = v * (radiusTop - radiusBottom) + radiusBottom;
    const yPos = v * height - halfHeight;

    for (let x = 0; x <= radialSegments; x++) {
      const u = x / radialSegments;
      const theta = u * Math.PI * 2;
      const sinTheta = Math.sin(theta);
      const cosTheta = Math.cos(theta);

      vertices[offset++] = radius * sinTheta;
      vertices[offset++] = yPos;
      vertices[offset++] = radius * cosTheta;

      vertices[offset++] = sinTheta / normalLength;
      vertices[offset++] = slope / normalLength;
      vertices[offset++] = cosTheta / normalLength;

      vertices[offset++] = u;
      vertices[offset++] = 1 - v;
    }
  }

  const indexCount = radialSegments * heightSegments * 6;
  const indices = createIndexArray(indexCount, vertexCount);

  let idx = 0;
  for (let y = 0; y < heightSegments; y++) {
    for (let x = 0; x < radialSegments; x++) {
      const a = (radialSegments + 1) * y + x;
      const b = (radialSegments + 1) * (y + 1) + x;
      const c = (radialSegments + 1) * (y + 1) + x + 1;
      const d = (radialSegments + 1) * y + x + 1;

      indices[idx++] = a;
      indices[idx++] = b;
      indices[idx++] = d;

      indices[idx++] = b;
      indices[idx++] = c;
      indices[idx++] = d;
    }
  }

  return {
    vertices,
    indices,
    vertexCount,
    indexCount,
    attributes: [
      { name: 'position', type: 'float3' },
      { name: 'normal', type: 'float3' },
      { name: 'uv0', type: 'float2' }
    ]
  };
}

/**
 * Interleave vertex attributes
 */
export function interleaveAttributes(attributes: Record<string, Float32Array>, vertexCount: number): Float32Array {
  if (vertexCount <= 0) {
    throw new RangeError('vertexCount must be > 0');
  }

  let stride = 0;
  const entries = Object.entries(attributes);
  const attrSizes: number[] = [];

  for (const [name, data] of entries) {
    if (data.length % vertexCount !== 0) {
      throw new RangeError(`Attribute '${name}' length (${data.length}) is not divisible by vertexCount (${vertexCount})`);
    }
    const size = data.length / vertexCount;
    attrSizes.push(size);
    stride += size;
  }

  const result = new Float32Array(vertexCount * stride);
  let offset = 0;
  for (let i = 0; i < vertexCount; i++) {
    for (let a = 0; a < entries.length; a++) {
      const data = entries[a][1];
      const size = attrSizes[a];
      const base = i * size;
      for (let j = 0; j < size; j++) {
        result[offset++] = data[base + j];
      }
    }
  }

  return result;
}

/**
 * Calculate normals for a mesh
 */
export function calculateNormals(positions: Float32Array, indices: Uint16Array | Uint32Array): Float32Array {
  if (positions.length % 3 !== 0) {
    throw new RangeError('positions length must be a multiple of 3');
  }
  if (indices.length % 3 !== 0) {
    throw new RangeError('indices length must be a multiple of 3');
  }

  const vertexCount = positions.length / 3;
  const normals = new Float32Array(vertexCount * 3);

  for (let i = 0; i < indices.length; i += 3) {
    const idx0 = indices[i];
    const idx1 = indices[i + 1];
    const idx2 = indices[i + 2];
    if (idx0 >= vertexCount || idx1 >= vertexCount || idx2 >= vertexCount) {
      throw new RangeError('Triangle index out of bounds for positions array');
    }

    const i0 = idx0 * 3;
    const i1 = idx1 * 3;
    const i2 = idx2 * 3;

    const v0x = positions[i0];
    const v0y = positions[i0 + 1];
    const v0z = positions[i0 + 2];
    const e1x = positions[i1] - v0x;
    const e1y = positions[i1 + 1] - v0y;
    const e1z = positions[i1 + 2] - v0z;
    const e2x = positions[i2] - v0x;
    const e2y = positions[i2 + 1] - v0y;
    const e2z = positions[i2 + 2] - v0z;

    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;

    normals[i0] += nx;
    normals[i0 + 1] += ny;
    normals[i0 + 2] += nz;
    normals[i1] += nx;
    normals[i1 + 1] += ny;
    normals[i1 + 2] += nz;
    normals[i2] += nx;
    normals[i2 + 1] += ny;
    normals[i2 + 2] += nz;
  }

  for (let i = 0; i < normals.length; i += 3) {
    const nx = normals[i];
    const ny = normals[i + 1];
    const nz = normals[i + 2];
    const length = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (length > 0) {
      normals[i] /= length;
      normals[i + 1] /= length;
      normals[i + 2] /= length;
    }
  }

  return normals;
}
