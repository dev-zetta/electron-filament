/**
 * Procedural 3D Geometry, Procedural PBR Textures, and Zero-Dependency OBJ/GLB Loaders
 * for Filament Studio (Electron 46 + Google Filament v1.81.2)
 */

'use strict';

// ─── Tangent Quaternion & Interleaved Vertex Packing ────────────────────────

function normalToTangentQuat(nx, ny, nz) {
  const len = Math.hypot(nx, ny, nz);
  if (len > 1e-6) { nx /= len; ny /= len; nz /= len; }
  else { nx = 0; ny = 1; nz = 0; }

  let ux = 0, uy = 1, uz = 0;
  if (Math.abs(ny) > 0.99) { ux = 1; uy = 0; uz = 0; }

  let tx = uy * nz - uz * ny;
  let ty = uz * nx - ux * nz;
  let tz = ux * ny - uy * nx;
  const tLen = Math.hypot(tx, ty, tz) || 1;
  tx /= tLen; ty /= tLen; tz /= tLen;

  const bx = ny * tz - nz * ty;
  const by = nz * tx - nx * tz;
  const bz = nx * ty - ny * tx;

  const trace = tx + by + nz;
  let qx, qy, qz, qw;
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1.0);
    qw = 0.25 / s; qx = (bz - ny) * s; qy = (nx - tz) * s; qz = (ty - bx) * s;
  } else if (tx > by && tx > nz) {
    const s = 2.0 * Math.sqrt(Math.max(1e-8, 1.0 + tx - by - nz));
    qw = (bz - ny) / s; qx = 0.25 * s; qy = (ty + bx) / s; qz = (nx + tz) / s;
  } else if (by > nz) {
    const s = 2.0 * Math.sqrt(Math.max(1e-8, 1.0 + by - tx - nz));
    qw = (nx - tz) / s; qx = (ty + bx) / s; qy = 0.25 * s; qz = (bz + ny) / s;
  } else {
    const s = 2.0 * Math.sqrt(Math.max(1e-8, 1.0 + nz - tx - by));
    qw = (ty - bx) / s; qx = (nx + tz) / s; qy = (bz + ny) / s; qz = 0.25 * s;
  }

  const qLen = Math.hypot(qx, qy, qz, qw) || 1;
  return [qx / qLen, qy / qLen, qz / qLen, qw / qLen];
}

function packInterleaved(positions, normals, uvs, indices) {
  const vertCount = Math.floor(positions.length / 3);
  const data = new Float32Array(vertCount * 9);
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  for (let i = 0; i < vertCount; i++) {
    const px = positions[i * 3], py = positions[i * 3 + 1], pz = positions[i * 3 + 2];
    if (px < minX) minX = px; if (px > maxX) maxX = px;
    if (py < minY) minY = py; if (py > maxY) maxY = py;
    if (pz < minZ) minZ = pz; if (pz > maxZ) maxZ = pz;

    const tq = normalToTangentQuat(normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]);
    const o = i * 9;
    data[o] = px; data[o + 1] = py; data[o + 2] = pz;
    data[o + 3] = tq[0]; data[o + 4] = tq[1]; data[o + 5] = tq[2]; data[o + 6] = tq[3];
    data[o + 7] = uvs[i * 2] ?? 0;
    data[o + 8] = uvs[i * 2 + 1] ?? 0;
  }

  return {
    vertexCount: vertCount,
    vertices: data,
    indices: indices instanceof Uint32Array ? indices : new Uint32Array(indices),
    boundingBox: [minX - 0.05, minY - 0.05, minZ - 0.05, maxX + 0.05, maxY + 0.05, maxZ + 0.05],
    triCount: Math.floor(indices.length / 3),
  };
}

// ─── Procedural Mesh Generators ─────────────────────────────────────────────

function createSphereMesh(radius = 1.0, slices = 40, stacks = 24) {
  const pos = [], nrm = [], uvs = [], idx = [];
  for (let st = 0; st <= stacks; st++) {
    const v = st / stacks;
    const phi = v * Math.PI;
    const sp = Math.sin(phi), cp = Math.cos(phi);
    for (let sl = 0; sl <= slices; sl++) {
      const u = sl / slices;
      const theta = u * Math.PI * 2;
      const nx = Math.cos(theta) * sp;
      const ny = cp;
      const nz = Math.sin(theta) * sp;
      pos.push(radius * nx, radius * ny, radius * nz);
      nrm.push(nx, ny, nz);
      uvs.push(u * 2, v);
    }
  }
  for (let st = 0; st < stacks; st++) {
    for (let sl = 0; sl < slices; sl++) {
      const a = st * (slices + 1) + sl;
      const b = a + slices + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return packInterleaved(pos, nrm, uvs, idx);
}

function createTorusKnotMesh(radius = 1.15, tube = 0.34, tubularSegs = 128, radialSegs = 24, p = 2, q = 3) {
  const pos = [], nrm = [], uvs = [], idx = [];
  function knotPoint(u) {
    const cu = Math.cos(u), su = Math.sin(u);
    const quOverP = (q / p) * u;
    const cs = Math.cos(quOverP);
    return [
      radius * (2 + cs) * 0.5 * cu,
      radius * (2 + cs) * 0.5 * su,
      radius * Math.sin(quOverP) * 0.5,
    ];
  }

  for (let i = 0; i <= tubularSegs; i++) {
    const u = (i / tubularSegs) * p * Math.PI * 2;
    const p1 = knotPoint(u);
    const p2 = knotPoint(u + 0.01);
    let tx = p2[0] - p1[0], ty = p2[1] - p1[1], tz = p2[2] - p1[2];
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen; ty /= tLen; tz /= tLen;

    let nx = p1[0] + p2[0], ny = p1[1] + p2[1], nz = p1[2] + p2[2];
    let bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
    const bLen = Math.hypot(bx, by, bz) || 1;
    bx /= bLen; by /= bLen; bz /= bLen;

    nx = by * tz - bz * ty; ny = bz * tx - bx * tz; nz = bx * ty - by * tx;
    const nLen = Math.hypot(nx, ny, nz) || 1;
    nx /= nLen; ny /= nLen; nz /= nLen;

    for (let j = 0; j <= radialSegs; j++) {
      const v = (j / radialSegs) * Math.PI * 2;
      const cx = -Math.cos(v), cy = Math.sin(v);
      const vnX = cx * nx + cy * bx;
      const vnY = cx * ny + cy * by;
      const vnZ = cx * nz + cy * bz;
      pos.push(p1[0] + tube * vnX, p1[1] + tube * vnY, p1[2] + tube * vnZ);
      nrm.push(vnX, vnY, vnZ);
      uvs.push(i / tubularSegs, j / radialSegs);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = (i + 1) * (radialSegs + 1) + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return packInterleaved(pos, nrm, uvs, idx);
}

function createTorusMesh(majorRadius = 2.0, minorRadius = 0.06, majorSegs = 72, minorSegs = 16) {
  const pos = [], nrm = [], uvs = [], idx = [];
  for (let i = 0; i <= majorSegs; i++) {
    const u = (i / majorSegs) * Math.PI * 2;
    const cu = Math.cos(u), su = Math.sin(u);
    for (let j = 0; j <= minorSegs; j++) {
      const v = (j / minorSegs) * Math.PI * 2;
      const cv = Math.cos(v), sv = Math.sin(v);
      const r = majorRadius + minorRadius * cv;
      pos.push(r * cu, minorRadius * sv, r * su);
      nrm.push(cv * cu, sv, cv * su);
      uvs.push((i / majorSegs) * 6, j / minorSegs);
    }
  }
  for (let i = 0; i < majorSegs; i++) {
    for (let j = 0; j < minorSegs; j++) {
      const a = i * (minorSegs + 1) + j;
      const b = (i + 1) * (minorSegs + 1) + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return packInterleaved(pos, nrm, uvs, idx);
}

function createBoxMesh(sx = 1, sy = 1, sz = 1) {
  const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
  const faces = [
    { n: [0, 0, 1],  v: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
    { n: [0, 0, -1], v: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]] },
    { n: [0, 1, 0],  v: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]] },
    { n: [0, -1, 0], v: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] },
    { n: [1, 0, 0],  v: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]] },
    { n: [-1, 0, 0], v: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]] },
  ];
  const pos = [], nrm = [], uvs = [], idx = [];
  faces.forEach((f, fi) => {
    const base = fi * 4;
    const fuv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (let i = 0; i < 4; i++) {
      pos.push(f.v[i][0], f.v[i][1], f.v[i][2]);
      nrm.push(f.n[0], f.n[1], f.n[2]);
      uvs.push(fuv[i][0], fuv[i][1]);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  return packInterleaved(pos, nrm, uvs, idx);
}

function createPlaneMesh(size = 24, uvRepeat = 1) {
  const h = size * 0.5;
  const pos = [-h, 0, -h,  h, 0, -h,  h, 0, h,  -h, 0, h];
  const nrm = [0, 1, 0,  0, 1, 0,  0, 1, 0,  0, 1, 0];
  const uvs = [0, 0,  uvRepeat, 0,  uvRepeat, uvRepeat,  0, uvRepeat];
  const idx = [0, 2, 1,  0, 3, 2];
  return packInterleaved(pos, nrm, uvs, idx);
}

// ─── Procedural RGBA8 Textures ──────────────────────────────────────────────

function generateProceduralTexture(pattern = 'checker', size = 256) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const u = x / size, v = y / size;
      let r = 220, g = 220, b = 220;

      if (pattern === 'checker') {
        const cx = Math.floor(u * 16), cy = Math.floor(v * 16);
        const dark = (cx + cy) % 2 === 0;
        r = dark ? 52 : 76; g = dark ? 58 : 84; b = dark ? 70 : 98;
      } else if (pattern === 'carbon') {
        const tx = Math.floor(x / 4), ty = Math.floor(y / 4);
        const diag = (tx + ty) % 2 === 0;
        const shade = diag ? 46 + ((x % 4) * 7) : 28 + ((y % 4) * 6);
        r = shade; g = shade + 3; b = shade + 8;
      } else if (pattern === 'brushed') {
        const streak = Math.sin(y * 1.9 + Math.sin(x * 0.05) * 2.0) * 14 + Math.cos(y * 5.1) * 8;
        const base = Math.max(0, Math.min(255, Math.round(196 + streak)));
        r = base; g = Math.min(255, base + 4); b = Math.min(255, base + 10);
      } else if (pattern === 'uvgrid') {
        const gx = x % 32 === 0 || x % 32 === 1;
        const gy = y % 32 === 0 || y % 32 === 1;
        if (gx || gy) {
          r = 245; g = 245; b = 250;
        } else {
          r = Math.round(60 + u * 180);
          g = Math.round(60 + v * 170);
          b = Math.round(210 - u * 120);
        }
      } else if (pattern === 'marble') {
        const n = Math.sin((u * 6 + Math.sin(v * 9 + u * 4) * 0.7) * Math.PI);
        const vein = Math.pow(Math.abs(n), 0.35);
        r = Math.round(135 + vein * 110);
        g = Math.round(140 + vein * 105);
        b = Math.round(150 + vein * 98);
      } else if (pattern === 'planet') {
        const band = Math.sin(v * Math.PI * 10 + Math.sin(u * Math.PI * 4) * 0.6);
        const swirl = Math.cos(u * Math.PI * 6 + v * 8) * 0.5 + 0.5;
        r = Math.round(40 + swirl * 70 + (band > 0 ? 45 : 0));
        g = Math.round(95 + (band * 0.5 + 0.5) * 95);
        b = Math.round(155 + (1 - swirl) * 85);
      }

      data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
    }
  }
  return { width: size, height: size, data };
}

// ─── Zero-Dependency OBJ & GLB Loaders (Auto-Normalized to Studio Bounds) ───

function normalizeMesh(positions, normals, uvs, indices) {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const extent = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 1e-5);
  const scale = 3.2 / extent;
  const outPos = new Float32Array(positions.length);
  for (let i = 0; i < positions.length; i += 3) {
    outPos[i]     = (positions[i] - cx) * scale;
    outPos[i + 1] = (positions[i + 1] - minY) * scale;
    outPos[i + 2] = (positions[i + 2] - cz) * scale;
  }
  return packInterleaved(outPos, normals, uvs, indices);
}

function computeFlatNormals(positions, indices) {
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    const e1x = positions[b] - positions[a], e1y = positions[b + 1] - positions[a + 1], e1z = positions[b + 2] - positions[a + 2];
    const e2x = positions[c] - positions[a], e2y = positions[c + 1] - positions[a + 1], e2z = positions[c + 2] - positions[a + 2];
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    normals[a] += nx; normals[a + 1] += ny; normals[a + 2] += nz;
    normals[b] += nx; normals[b + 1] += ny; normals[b + 2] += nz;
    normals[c] += nx; normals[c + 1] += ny; normals[c + 2] += nz;
  }
  return normals;
}

function parseOBJ(text) {
  const rawPos = [], rawNrm = [], rawUv = [];
  const pos = [], nrm = [], uvs = [], idx = [];
  const lines = text.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line[0] === '#') continue;
    const parts = line.split(/\s+/);
    if (parts[0] === 'v' && parts.length >= 4) {
      rawPos.push(parseFloat(parts[1]), parseFloat(parts[2]), parseFloat(parts[3]));
    } else if (parts[0] === 'vn' && parts.length >= 4) {
      rawNrm.push(parseFloat(parts[1]), parseFloat(parts[2]), parseFloat(parts[3]));
    } else if (parts[0] === 'vt' && parts.length >= 3) {
      rawUv.push(parseFloat(parts[1]), parseFloat(parts[2]));
    } else if (parts[0] === 'f' && parts.length >= 4) {
      const faceVerts = [];
      for (let i = 1; i < parts.length; i++) {
        const [viStr, tiStr, niStr] = parts[i].split('/');
        let vi = parseInt(viStr, 10);
        if (vi < 0) vi = rawPos.length / 3 + vi; else vi -= 1;
        let ti = tiStr ? parseInt(tiStr, 10) : -1;
        if (ti < 0 && tiStr) ti = rawUv.length / 2 + ti; else if (ti > 0) ti -= 1;
        let ni = niStr ? parseInt(niStr, 10) : -1;
        if (ni < 0 && niStr) ni = rawNrm.length / 3 + ni; else if (ni > 0) ni -= 1;
        faceVerts.push({ vi, ti, ni });
      }
      for (let t = 1; t < faceVerts.length - 1; t++) {
        const tri = [faceVerts[0], faceVerts[t], faceVerts[t + 1]];
        for (const fv of tri) {
          const outIdx = pos.length / 3;
          pos.push(rawPos[fv.vi * 3] || 0, rawPos[fv.vi * 3 + 1] || 0, rawPos[fv.vi * 3 + 2] || 0);
          if (fv.ni >= 0 && fv.ni * 3 + 2 < rawNrm.length) {
            nrm.push(rawNrm[fv.ni * 3], rawNrm[fv.ni * 3 + 1], rawNrm[fv.ni * 3 + 2]);
          } else {
            nrm.push(0, 0, 0);
          }
          if (fv.ti >= 0 && fv.ti * 2 + 1 < rawUv.length) {
            uvs.push(rawUv[fv.ti * 2], rawUv[fv.ti * 2 + 1]);
          } else {
            uvs.push(0, 0);
          }
          idx.push(outIdx);
        }
      }
    }
  }

  if (pos.length < 9) throw new Error('OBJ file contains no valid triangles.');
  const finalNormals = rawNrm.length > 0 ? nrm : computeFlatNormals(pos, idx);
  return normalizeMesh(pos, finalNormals, uvs, idx);
}

function parseGLB(buffer) {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  if (view.getUint32(0, true) !== 0x46546C67) throw new Error('Invalid GLB header (missing glTF magic).');
  const jsonLen = view.getUint32(12, true);
  const jsonText = Buffer.from(buffer.buffer, buffer.byteOffset + 20, jsonLen).toString('utf8');
  const gltf = JSON.parse(jsonText);

  const binChunkOffset = 20 + jsonLen;
  const binLen = view.getUint32(binChunkOffset, true);
  const binStart = buffer.byteOffset + binChunkOffset + 8;
  const binBuf = buffer.buffer;

  function readAccessor(accIndex) {
    const acc = gltf.accessors[accIndex];
    const bv = gltf.bufferViews[acc.bufferView];
    const byteOffset = binStart + (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[acc.type] || 1;
    const count = acc.count * comps;
    if (acc.componentType === 5126) return new Float32Array(binBuf, byteOffset, count);
    if (acc.componentType === 5123) return new Uint16Array(binBuf, byteOffset, count);
    if (acc.componentType === 5125) return new Uint32Array(binBuf, byteOffset, count);
    if (acc.componentType === 5121) return new Uint8Array(binBuf, byteOffset, count);
    throw new Error(`Unsupported glTF accessor componentType ${acc.componentType}`);
  }

  const allPos = [], allNrm = [], allUv = [], allIdx = [];
  for (const mesh of (gltf.meshes || [])) {
    for (const prim of (mesh.primitives || [])) {
      if (prim.attributes?.POSITION == null) continue;
      const pArr = readAccessor(prim.attributes.POSITION);
      const nArr = prim.attributes.NORMAL != null ? readAccessor(prim.attributes.NORMAL) : null;
      const uvArr = prim.attributes.TEXCOORD_0 != null ? readAccessor(prim.attributes.TEXCOORD_0) : null;
      const baseVertex = allPos.length / 3;
      const vCount = pArr.length / 3;

      for (let i = 0; i < vCount; i++) {
        allPos.push(pArr[i * 3], pArr[i * 3 + 1], pArr[i * 3 + 2]);
        if (nArr) allNrm.push(nArr[i * 3], nArr[i * 3 + 1], nArr[i * 3 + 2]);
        else allNrm.push(0, 0, 0);
        if (uvArr) allUv.push(uvArr[i * 2], uvArr[i * 2 + 1]);
        else allUv.push(0, 0);
      }
      if (prim.indices != null) {
        const iArr = readAccessor(prim.indices);
        for (let i = 0; i < iArr.length; i++) allIdx.push(baseVertex + iArr[i]);
      } else {
        for (let i = 0; i < vCount; i++) allIdx.push(baseVertex + i);
      }
    }
  }
  if (allPos.length < 9 || binLen === 0) throw new Error('GLB file contains no valid mesh geometry.');
  const hasNormals = allNrm.some((v) => v !== 0);
  const finalNrm = hasNormals ? allNrm : computeFlatNormals(allPos, allIdx);
  return normalizeMesh(allPos, finalNrm, allUv, allIdx);
}

module.exports = {
  createSphereMesh,
  createTorusKnotMesh,
  createTorusMesh,
  createBoxMesh,
  createPlaneMesh,
  generateProceduralTexture,
  parseOBJ,
  parseGLB,
};
