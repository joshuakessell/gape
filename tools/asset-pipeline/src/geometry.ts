// Pure array maths for the bake stage: node matrix, yaw, anchor and unit-footprint normalisation.
import { BASE_ANCHOR_FRACTION } from './budgets.js';

export type Anchor = 'bbox' | 'base';

export interface Normalised {
  positions: Float32Array;
  /** Uniform scale that was applied. */
  scale: number;
  /** [width, height, depth] after normalisation. */
  bbox: [number, number, number];
  /** Largest horizontal distance of any vertex from the origin. */
  reach: number;
}

// Exact sin/cos for the four allowed yaws, so 90 degrees leaves no 1e-16 residue.
const TRIG: Record<number, [number, number]> = {
  0: [1, 0],
  90: [0, 1],
  180: [-1, 0],
  270: [0, -1],
};

function trigOf(deg: number): [number, number] {
  const exact = TRIG[((deg % 360) + 360) % 360];
  if (exact) return exact;
  const rad = (deg * Math.PI) / 180;
  return [Math.cos(rad), Math.sin(rad)];
}

/** Rotate xyz triples about +y (right-handed): x' = x cos + z sin, z' = -x sin + z cos. */
export function rotateYaw(data: Float32Array, deg: number): Float32Array {
  const [c, s] = trigOf(deg);
  const out = new Float32Array(data.length);
  for (let i = 0; i < data.length; i += 3) {
    const x = data[i] ?? 0;
    const z = data[i + 2] ?? 0;
    out[i] = x * c + z * s;
    out[i + 1] = data[i + 1] ?? 0;
    out[i + 2] = -x * s + z * c;
  }
  return out;
}

type Mat3 = readonly [number, number, number, number, number, number, number, number, number];

/** The 3x3 linear part of a column-major 4x4 matrix, as columns [c0, c1, c2]. */
function linear(m: ArrayLike<number>): Mat3 {
  return [m[0] ?? 0, m[1] ?? 0, m[2] ?? 0, m[4] ?? 0, m[5] ?? 0, m[6] ?? 0, m[8] ?? 0, m[9] ?? 0, m[10] ?? 0];
}

/** Determinant of the linear part; negative means the matrix mirrors the model and flips triangle winding. */
export function determinant3(m: ArrayLike<number>): number {
  const [a, b, c, d, e, f, g, h, i] = linear(m);
  return a * (e * i - f * h) - d * (b * i - c * h) + g * (b * f - c * e);
}

/** Inverse transpose of the linear part (column-major), the matrix normals must use; the linear part itself if singular. */
export function normalMatrix(m: ArrayLike<number>): Mat3 {
  const [a, b, c, d, e, f, g, h, i] = linear(m);
  const det = determinant3(m);
  if (Math.abs(det) < 1e-12) return linear(m);
  // Cofactors of a column-major matrix are the columns of the inverse transpose, times det.
  const cof: number[] = [e * i - f * h, f * g - d * i, d * h - e * g, c * h - b * i, a * i - c * g, b * g - a * h, b * f - c * e, c * d - a * f, a * e - b * d];
  return cof.map((v) => v / det) as unknown as Mat3;
}

/** Swap two indices of every triangle, reversing its winding. */
export function flipWinding(indices: Uint32Array): Uint32Array {
  const out = indices.slice();
  for (let t = 0; t + 2 < out.length; t += 3) {
    out[t + 1] = indices[t + 2] ?? 0;
    out[t + 2] = indices[t + 1] ?? 0;
  }
  return out;
}

/** Apply a column-major 4x4 matrix to xyz points, or its inverse transpose (renormalised) to normals. */
export function applyMatrix(data: Float32Array, m: ArrayLike<number>, kind: 'point' | 'normal'): Float32Array {
  const use = kind === 'point' ? m : normalMatrix(m);
  const out = new Float32Array(data.length);
  const stride = kind === 'point' ? 4 : 3;
  const t = kind === 'point' ? 1 : 0;
  for (let i = 0; i < data.length; i += 3) {
    const x = data[i] ?? 0;
    const y = data[i + 1] ?? 0;
    const z = data[i + 2] ?? 0;
    const row = (r: number): number => (use[r] ?? 0) * x + (use[r + stride] ?? 0) * y + (use[r + 2 * stride] ?? 0) * z + (use[r + 3 * stride] ?? 0) * t;
    out[i] = row(0);
    out[i + 1] = row(1);
    out[i + 2] = row(2);
  }
  return kind === 'normal' ? unitLength(out) : out;
}

function unitLength(data: Float32Array): Float32Array {
  for (let i = 0; i < data.length; i += 3) {
    const x = data[i] ?? 0;
    const y = data[i + 1] ?? 0;
    const z = data[i + 2] ?? 0;
    const len = Math.hypot(x, y, z) || 1;
    data[i] = x / len;
    data[i + 1] = y / len;
    data[i + 2] = z / len;
  }
  return data;
}

interface Bounds {
  min: [number, number, number];
  max: [number, number, number];
}

function grow(b: Bounds, data: Float32Array, at: number): void {
  for (let a = 0; a < 3; a++) {
    const v = data[at + a] ?? 0;
    b.min[a] = Math.min(b.min[a] ?? v, v);
    b.max[a] = Math.max(b.max[a] ?? v, v);
  }
}

function boundsOf(data: Float32Array, ok: (y: number) => boolean = () => true): Bounds {
  const b: Bounds = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  for (let i = 0; i < data.length; i += 3) {
    if (ok(data[i + 1] ?? 0)) grow(b, data, i);
  }
  return b;
}

/** The x/z centre used as the model's origin: the whole bbox, or only the bottom 6% of the height. */
export function anchorCentre(data: Float32Array, anchor: Anchor): { cx: number; cz: number } {
  const all = boundsOf(data);
  const limit = all.min[1] + (all.max[1] - all.min[1]) * BASE_ANCHOR_FRACTION;
  const b = anchor === 'base' ? boundsOf(data, (y) => y <= limit) : all;
  return { cx: (b.min[0] + b.max[0]) / 2, cz: (b.min[2] + b.max[2]) / 2 };
}

/** Centre on x/z, put the base at y = 0 and scale uniformly so the larger horizontal extent is 1. */
export function normalise(data: Float32Array, anchor: Anchor): Normalised {
  const { cx, cz } = anchorCentre(data, anchor);
  const b = boundsOf(data);
  const width = b.max[0] - b.min[0];
  const depth = b.max[2] - b.min[2];
  const scale = 1 / Math.max(width, depth, 1e-9);
  const positions = new Float32Array(data.length);
  let reach = 0;
  for (let i = 0; i < data.length; i += 3) {
    const x = ((data[i] ?? 0) - cx) * scale;
    const z = ((data[i + 2] ?? 0) - cz) * scale;
    positions[i] = x;
    positions[i + 1] = ((data[i + 1] ?? 0) - b.min[1]) * scale;
    positions[i + 2] = z;
    reach = Math.max(reach, Math.hypot(x, z));
  }
  return { positions, scale, bbox: [width * scale, (b.max[1] - b.min[1]) * scale, depth * scale], reach };
}

/** Any typed array an attribute accessor can hold (float positions, normalised byte colours, ...). */
export type VertexData = Float32Array | Uint8Array | Int8Array | Uint16Array | Int16Array | Uint32Array;

export interface Stream {
  data: VertexData;
  /** Elements per vertex. */
  size: number;
}

/** Drop vertices no index references, renumbering indices in first-use order. Every stream is remapped the same way. */
export function compactVertices(indices: Uint32Array, streams: readonly Stream[]): { indices: Uint32Array; streams: VertexData[] } {
  const remap = new Map<number, number>();
  const out = indices.map((old) => {
    let next = remap.get(old);
    if (next === undefined) {
      next = remap.size;
      remap.set(old, next);
    }
    return next;
  });
  const packed = streams.map(({ data, size }) => {
    const copy = new (data.constructor as new (length: number) => VertexData)(remap.size * size);
    for (const [old, now] of remap) copy.set(data.subarray(old * size, old * size + size), now * size);
    return copy;
  });
  return { indices: out, streams: packed };
}
