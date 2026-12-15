import type { Vec2 } from './vec2.js';

/** A concrete prop placed in the world, keyed by a stable uid. */
export interface PlacedProp {
  uid: number;
  defId: string;
  pos: Vec2;
  rotationY: number;
}

/** Nothing is placed within this distance (plus its own radius) of the start point at the origin. */
export const SPAWN_CLEAR_RADIUS = 2;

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
