import type { BlockUse, CityParams, Rect, Zone, ZoneKind } from './types.js';

const USES: readonly BlockUse[] = ['lots', 'park', 'plaza'];

function fail(field: string, why: string): never {
  throw new Error(`invalid city params: ${field} ${why}`);
}

function requireCount(value: number, field: string, min: number): void {
  if (!Number.isInteger(value) || value < min) fail(field, `must be an integer of at least ${min}`);
}

function requireSize(value: number, field: string): void {
  if (!Number.isFinite(value) || value <= 0) fail(field, 'must be a finite number above 0');
}

function requireUses(uses: readonly BlockUse[]): void {
  if (uses.length !== 4) fail('quadrantUses', 'must have exactly 4 entries');
  if (!uses.every((u) => USES.includes(u))) fail('quadrantUses', 'must only hold lots, park or plaza');
}

/** Throw a named error when the params cannot build a city; called once at startup. */
export function assertCityParams(p: CityParams): void {
  requireCount(p.blocks, 'blocks', 2);
  if (p.blocks % 2 !== 0) fail('blocks', 'must be even');
  requireSize(p.block, 'block');
  requireSize(p.sidewalk, 'sidewalk');
  requireSize(p.road, 'road');
  if (2 * p.sidewalk >= p.block) fail('sidewalk', 'is too wide for the block');
  requireCount(p.lotsPerSide, 'lotsPerSide', 1);
  requireUses(p.quadrantUses);
  if (!Number.isInteger(p.seed) || p.seed < 0 || p.seed >= 0xffffffff) fail('seed', 'must be an integer from 0 to 4294967294');
}

/** Half the city's width: blocks, roads between them and an outer ring road. */
export function halfExtent(p: CityParams): number {
  return (p.blocks * p.block + (p.blocks + 1) * p.road) / 2;
}

/** Where block i starts along one axis. */
export function blockStart(p: CityParams, i: number): number {
  return -halfExtent(p) + p.road + i * (p.block + p.road);
}

function roadStart(p: CityParams, i: number): number {
  return blockStart(p, i) - p.road;
}

interface Size {
  w: number;
  h: number;
}

function rectAt(x: number, z: number, size: Size): Rect {
  return { x0: x, z0: z, x1: x + size.w, z1: z + size.h };
}

interface ZoneInfo {
  kind: ZoneKind;
  block: number;
  intersection?: boolean;
}

function addZone(out: Zone[], rect: Rect, info: ZoneInfo): void {
  const alongZ = rect.z1 - rect.z0 > rect.x1 - rect.x0;
  const { kind, block, intersection = false } = info;
  out.push({ id: out.length, kind, rect, block, axis: alongZ ? 'z' : 'x', intersection });
}

function forGrid(nx: number, nz: number, fn: (i: number, j: number) => void): void {
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) fn(i, j);
}

function addRoads(p: CityParams, out: Zone[]): void {
  const n = p.blocks;
  const square = { w: p.road, h: p.road };
  const alongX = { w: p.block, h: p.road };
  const alongZ = { w: p.road, h: p.block };
  forGrid(n + 1, n + 1, (i, j) =>
    addZone(out, rectAt(roadStart(p, i), roadStart(p, j), square), { kind: 'road', block: -1, intersection: true }),
  );
  forGrid(n, n + 1, (i, j) => addZone(out, rectAt(blockStart(p, i), roadStart(p, j), alongX), { kind: 'road', block: -1 }));
  forGrid(n + 1, n, (i, j) => addZone(out, rectAt(roadStart(p, i), blockStart(p, j), alongZ), { kind: 'road', block: -1 }));
}

/** Four sidewalk strips around a block: the two along x at full width, then the two along z between them. */
function sidewalkRing(b: Rect, s: number): Rect[] {
  return [
    { x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z0 + s },
    { x0: b.x0, z0: b.z1 - s, x1: b.x1, z1: b.z1 },
    { x0: b.x0, z0: b.z0 + s, x1: b.x0 + s, z1: b.z1 - s },
    { x0: b.x1 - s, z0: b.z0 + s, x1: b.x1, z1: b.z1 - s },
  ];
}

function lotRects(inner: Rect, n: number): Rect[] {
  const size = { w: (inner.x1 - inner.x0) / n, h: (inner.z1 - inner.z0) / n };
  const out: Rect[] = [];
  forGrid(n, n, (i, j) => out.push(rectAt(inner.x0 + i * size.w, inner.z0 + j * size.h, size)));
  return out;
}

interface BlockCtx {
  p: CityParams;
  out: Zone[];
}

function addBlock(ctx: BlockCtx, index: number, use: BlockUse): void {
  const { p, out } = ctx;
  const size = { w: p.block, h: p.block };
  const b = rectAt(blockStart(p, index % p.blocks), blockStart(p, Math.floor(index / p.blocks)), size);
  for (const r of sidewalkRing(b, p.sidewalk)) addZone(out, r, { kind: 'sidewalk', block: index });
  const inner = { x0: b.x0 + p.sidewalk, z0: b.z0 + p.sidewalk, x1: b.x1 - p.sidewalk, z1: b.z1 - p.sidewalk };
  if (use !== 'lots') return addZone(out, inner, { kind: use, block: index });
  for (const r of lotRects(inner, p.lotsPerSide)) addZone(out, r, { kind: 'lot', block: index });
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** One use per block: each 2 x 2-block quadrant gets its own shuffle of the same four uses. */
function assignUses(p: CityParams, rng: () => number): BlockUse[] {
  const uses: BlockUse[] = new Array<BlockUse>(p.blocks * p.blocks);
  const q = p.blocks / 2;
  forGrid(q, q, (qx, qz) => {
    const order = shuffle(p.quadrantUses, rng);
    order.forEach((use, k) => {
      uses[(qz * 2 + Math.floor(k / 2)) * p.blocks + qx * 2 + (k % 2)] = use;
    });
  });
  return uses;
}

/** Every zone of the city and the use of each block, from the params and one seeded stream. */
export function buildZones(p: CityParams, rng: () => number): { zones: Zone[]; uses: BlockUse[] } {
  const zones: Zone[] = [];
  const uses = assignUses(p, rng);
  addRoads(p, zones);
  uses.forEach((use, index) => addBlock({ p, out: zones }, index, use));
  return { zones, uses };
}
