import { describe, expect, it } from 'vitest';
import type { HoleCore } from '../holes.js';
import {
  decide,
  DECISION_INTERVAL,
  type DecideInput,
  firstDecisionAt,
  propUtility,
  rivalRng,
  senseRadius,
} from '../rivalAi.js';
import { ARRIVE_RADIUS, steerDir } from '../rivalGoals.js';
import { dist2 } from '../vec2.js';

const BOUNDS = { halfW: 59, halfH: 59 };

const hole = (id: string, x: number, z: number, radius: number, score = 0, alive = true): HoleCore => ({
  id,
  pos: { x, z },
  growth: { radius, score, tier: 0 },
  alive,
});

const input = (patch: Partial<DecideInput> = {}): DecideInput => {
  const self = hole('r1', 0, 0, 1.5);
  return { self, holes: [self], prop: null, aggression: 0.5, bounds: BOUNDS, ...patch };
};

describe('seek and wander', () => {
  it('seeks the prop it senses', () => {
    const d = decide(input({ prop: { pos: { x: 10, z: 0 }, points: 3 } }), rivalRng(1));
    expect(d.mode).toBe('seek');
    expect(d.goal).toEqual({ x: 10, z: 0 });
    expect(d.target).toBeNull();
  });

  it('wanders 12 to 24 away, inside the bounds, when it senses nothing', () => {
    const d = decide(input(), rivalRng(1));
    expect(d.mode).toBe('wander');
    expect(Math.abs(d.goal.x)).toBeLessThanOrEqual(59);
    expect(Math.abs(d.goal.z)).toBeLessThanOrEqual(59);
    const away = dist2({ x: 0, z: 0 }, d.goal);
    expect(away).toBeGreaterThanOrEqual(12);
    expect(away).toBeLessThanOrEqual(24);
  });

  it('clamps a wander goal that would leave the map', () => {
    const self = hole('r1', 58, 58, 1.5);
    for (let i = 1; i <= 20; i++) {
      const d = decide(input({ self, holes: [self] }), rivalRng(i));
      expect(Math.abs(d.goal.x)).toBeLessThanOrEqual(59);
      expect(Math.abs(d.goal.z)).toBeLessThanOrEqual(59);
    }
  });
});

describe('seeded streams', () => {
  it('replays identically from the same seed', () => {
    const run = (id: number) => {
      const rng = rivalRng(id);
      return Array.from({ length: 50 }, (_, i) =>
        decide(input({ prop: i % 2 ? { pos: { x: i, z: 1 }, points: 2 } : null }), rng),
      );
    };
    expect(run(1)).toEqual(run(1));
  });

  it('differs between rival ids', () => {
    expect(decide(input(), rivalRng(1)).goal).not.toEqual(decide(input(), rivalRng(2)).goal);
  });
});

describe('steering and schedule', () => {
  it('steers by a unit vector toward the goal, and stops on arrival', () => {
    const dir = steerDir({ x: 0, z: 0 }, { x: 3, z: 4 });
    expect(dir.x).toBeCloseTo(0.6);
    expect(dir.z).toBeCloseTo(0.8);
    expect(steerDir({ x: 0, z: 0 }, { x: ARRIVE_RADIUS, z: 0 })).toEqual({ x: 0, z: 0 });
  });

  it('bounds the sense radius and values props by points per distance', () => {
    expect(senseRadius(1.5)).toBe(14.5);
    expect(propUtility(3, 2)).toBe(1);
  });

  it('staggers first decisions over one interval', () => {
    expect(DECISION_INTERVAL).toBe(0.2);
    expect([0, 1, 2].map((k) => firstDecisionAt(k, 3))).toEqual([0, 0.2 / 3, 0.4 / 3]);
    expect(firstDecisionAt(0, 0)).toBe(0);
  });
});
