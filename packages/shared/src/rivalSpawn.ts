import type { Vec2 } from './vec2.js';
import { dist2 } from './vec2.js';

/** Rivals start at least this far from the player's start. */
export const SPAWN_MIN_DIST = 20;

/** The player start to keep clear of, and how clear. */
export interface SpawnAvoid {
  pos: Vec2;
  minDist: number;
}

interface Indexed {
  p: Vec2;
  i: number;
}

/** Quadrant order: (+x,+z), (-x,+z), (-x,-z), (+x,-z). Points on an axis belong to none. */
function quadrantOf(p: Vec2): number {
  if (p.x === 0 || p.z === 0) return -1;
  if (p.z > 0) return p.x > 0 ? 0 : 1;
  return p.x < 0 ? 2 : 3;
}

const fromOrigin = (a: Indexed, b: Indexed): number => dist2(a.p, { x: 0, z: 0 }) - dist2(b.p, { x: 0, z: 0 }) || a.i - b.i;

function groupByQuadrant(candidates: readonly Vec2[], avoid: SpawnAvoid): Indexed[][] {
  const groups: Indexed[][] = [[], [], [], []];
  candidates.forEach((p, i) => {
    const q = quadrantOf(p);
    if (q >= 0 && dist2(p, avoid.pos) >= avoid.minDist) groups[q]?.push({ p, i });
  });
  return groups.map((g) => g.sort(fromOrigin));
}

/**
 * Spread-out rival starts from the passed-in candidates: one per quadrant first, in a fixed
 * order, then round-robin again, each quadrant offering its nearest-to-centre point first.
 * Points are distinct, off the axes and at least avoid.minDist from the player's start; asking
 * for more than exist returns what exists. The input is not changed.
 */
export function pickSpawnPoints(candidates: readonly Vec2[], count: number, avoid: SpawnAvoid): Vec2[] {
  const groups = groupByQuadrant(candidates, avoid);
  const picked: Vec2[] = [];
  for (let round = 0; picked.length < count; round++) {
    const row = groups.map((g) => g[round]).filter((e): e is Indexed => e !== undefined);
    if (row.length === 0) break;
    row.slice(0, count - picked.length).forEach((e) => picked.push({ x: e.p.x, z: e.p.z }));
  }
  return picked;
}
