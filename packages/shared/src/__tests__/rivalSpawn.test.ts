import { describe, expect, it } from 'vitest';
import { pickSpawnPoints, SPAWN_MIN_DIST } from '../rivalSpawn.js';
import type { Vec2 } from '../vec2.js';
import { dist2 } from '../vec2.js';

const AXIS = [-56, -28, 0, 28, 56];
const CROSSINGS: Vec2[] = AXIS.flatMap((z) => AXIS.map((x) => ({ x, z })));
const START = { pos: { x: 0, z: 0 }, minDist: SPAWN_MIN_DIST };

describe('pickSpawnPoints', () => {
  it('takes one per quadrant first, in a fixed order', () => {
    expect(pickSpawnPoints(CROSSINGS, 3, START)).toEqual([
      { x: 28, z: 28 },
      { x: -28, z: 28 },
      { x: -28, z: -28 },
    ]);
    expect(pickSpawnPoints(CROSSINGS, 4, START)[3]).toEqual({ x: 28, z: -28 });
  });

  it('goes round again for seven, distinct and clear of the start', () => {
    const picks = pickSpawnPoints(CROSSINGS, 7, START);
    const keys = new Set(picks.map((p) => `${p.x},${p.z}`));
    expect(keys.size).toBe(7);
    picks.forEach((p) => expect(dist2(p, START.pos)).toBeGreaterThanOrEqual(20));
    expect(picks[4]).toEqual({ x: 56, z: 28 });
    expect(picks.filter((p) => p.x > 0 && p.z < 0)).toHaveLength(1);
  });

  it('returns none for zero and only what exists when asked for too many', () => {
    expect(pickSpawnPoints(CROSSINGS, 0, START)).toEqual([]);
    const all = pickSpawnPoints(CROSSINGS, 20, START);
    expect(all).toHaveLength(16);
    expect(new Set(all.map((p) => `${p.x},${p.z}`)).size).toBe(16);
  });

  it('does not change the input and returns fresh points', () => {
    const copy = JSON.parse(JSON.stringify(CROSSINGS)) as Vec2[];
    const picks = pickSpawnPoints(CROSSINGS, 4, START);
    expect(CROSSINGS).toEqual(copy);
    expect(CROSSINGS).not.toContain(picks[0]);
  });

  it('keeps clear of a start away from the origin', () => {
    const picks = pickSpawnPoints(CROSSINGS, 7, { pos: { x: 28, z: 28 }, minDist: 20 });
    picks.forEach((p) => expect(dist2(p, { x: 28, z: 28 })).toBeGreaterThanOrEqual(20));
  });
});
