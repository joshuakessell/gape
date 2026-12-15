import type { Bounds } from './movement.js';
import { type ContentManifest, type PropDef, circumscribedRadius } from './manifest.js';
import type { Vec2 } from './vec2.js';

/** A concrete prop placed in the world, keyed by a stable uid. */
export interface PlacedProp {
  uid: number;
  defId: string;
  pos: Vec2;
  rotationY: number;
}

interface Circle {
  x: number;
  z: number;
  r: number;
}

interface PlaceCtx {
  rng: () => number;
  bounds: Bounds;
  placed: Circle[];
}

/** Candidate positions tried per prop before the last one is kept. */
export const PLACE_TRIES = 40;
/** Minimum empty space between two placed props. */
export const PLACE_GAP = 0.1;
/** Nothing is placed within this distance (plus its own radius) of the start point at the origin. */
export const SPAWN_CLEAR_RADIUS = 2;

/** Circumscribed ground radius, so no rotation can make two colliders overlap (the one shared rule). */
export function placementRadius(def: PropDef): number {
  return circumscribedRadius(def);
}

/** Deterministic 32-bit PRNG; same seed → same stream (client + future server). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isClear(c: Circle, placed: readonly Circle[]): boolean {
  if (Math.hypot(c.x, c.z) < SPAWN_CLEAR_RADIUS + c.r) return false;
  return placed.every((o) => Math.hypot(c.x - o.x, c.z - o.z) >= c.r + o.r + PLACE_GAP);
}

function candidate(r: number, ctx: PlaceCtx): Circle {
  const x = (ctx.rng() * 2 - 1) * (ctx.bounds.halfW - r);
  const z = (ctx.rng() * 2 - 1) * (ctx.bounds.halfH - r);
  return { x, z, r };
}

/** Place one prop inside the bounds: the first clear candidate of PLACE_TRIES, else the last one tried. */
function placeOne(def: PropDef, uid: number, ctx: PlaceCtx): PlacedProp {
  const r = placementRadius(def);
  let c = candidate(r, ctx);
  for (let i = 1; i < PLACE_TRIES && !isClear(c, ctx.placed); i++) c = candidate(r, ctx);
  ctx.placed.push(c);
  return { uid, defId: def.id, pos: { x: c.x, z: c.z }, rotationY: ctx.rng() * Math.PI * 2 };
}

/** Scatter every archetype's spawnCount (0 when absent) across the play area from one seed. */
export function placeProps(manifest: ContentManifest, bounds: Bounds, seed: number): PlacedProp[] {
  const ctx: PlaceCtx = { rng: mulberry32(seed), bounds, placed: [] };
  const placed: PlacedProp[] = [];
  let uid = 0;
  for (const def of manifest.props) {
    for (let i = 0; i < (def.spawnCount ?? 0); i++) placed.push(placeOne(def, uid++, ctx));
  }
  return placed;
}
