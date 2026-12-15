import { describe, expect, it } from 'vitest';
import type { HoleCore } from '../holes.js';
import {
  OPENING_GRACE,
  decide,
  DECISION_INTERVAL,
  type DecideInput,
  firstDecisionAt,
  propUtility,
  rivalRng,
  senseRadius,
} from '../rivalAi.js';
import { ARRIVE_RADIUS, fleeGoal, steerDir } from '../rivalGoals.js';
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
  return { self, holes: [self], prop: null, aggression: 0.5, elapsed: OPENING_GRACE, bounds: BOUNDS, ...patch };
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

describe('flee', () => {
  const rival = hole('r1', 0, 0, 1.5);
  const flee = (other: HoleCore) => decide(input({ self: rival, holes: [rival, other] }), rivalRng(1));

  it('runs from a larger hole inside its radius plus 4, away from it', () => {
    const threat = hole('big', 5, 0, 2.7);
    const d = flee(threat);
    expect(d.mode).toBe('flee');
    expect(d.target).toBe('big');
    expect(dist2(d.goal, threat.pos)).toBeGreaterThan(dist2(rival.pos, threat.pos));
  });

  it('ignores a larger hole farther than its radius plus 4', () => {
    expect(flee(hole('big', 8, 0, 2.7)).mode).toBe('wander');
  });

  it('ignores equal-size and dead larger holes', () => {
    expect(flee(hole('eq', 1, 0, 1.5)).mode).not.toBe('flee');
    expect(flee(hole('dead', 2, 0, 2.7, 0, false)).mode).not.toBe('flee');
  });

  it('runs toward the map centre when sitting on the threat', () => {
    const d = decide(input({ self: hole('r1', 20, 0, 1.5), holes: [hole('r1', 20, 0, 1.5), hole('big', 20, 0, 2.7)] }), rivalRng(1));
    expect(d.goal.x).toBeLessThan(20);
  });

  it('turns along the wall instead of pinning itself against it', () => {
    const goal = fleeGoal({ x: 58, z: 20 }, { x: 54, z: 18 }, BOUNDS);
    expect(Math.abs(goal.x)).toBeLessThanOrEqual(59);
    expect(Math.abs(goal.z)).toBeLessThanOrEqual(59);
    expect(goal).not.toEqual({ x: 59, z: 20 + (2 / Math.hypot(4, 2)) * 16 });
    expect(goal.x).toBeLessThan(58);
    const step = { x: 58 + steerDir({ x: 58, z: 20 }, goal).x, z: 20 + steerDir({ x: 58, z: 20 }, goal).z };
    expect(dist2(step, { x: 54, z: 18 })).toBeGreaterThan(dist2({ x: 58, z: 20 }, { x: 54, z: 18 }));
  });

  it('breaks the tie at the origin by running along +x', () => {
    const goal = fleeGoal({ x: 0, z: 0 }, { x: 0, z: 0 }, BOUNDS);
    expect(goal).toEqual({ x: 16, z: 0 });
  });

  it('turns clockwise when that side faces the map centre', () => {
    const goal = fleeGoal({ x: 58, z: -20 }, { x: 54, z: -18 }, BOUNDS);
    expect(goal.z).toBeLessThan(-20);
    expect(goal.x).toBeLessThan(58);
  });
});

describe('chase', () => {
  const big = hole('r1', 0, 0, 2.7);
  const prey = (score: number, patch: Partial<HoleCore> = {}): HoleCore => ({ ...hole('p', 3, 0, 1.5, score), ...patch });
  const prop = { pos: { x: 0, z: 3 }, points: 1 };
  const go = (aggression: number, other: HoleCore, withProp = true) =>
    decide(input({ self: big, holes: [big, other], aggression, prop: withProp ? prop : null }), rivalRng(1));

  it('hunts a smaller hole when aggression makes it worth more than the prop', () => {
    const d = go(0.5, prey(40));
    expect(d.mode).toBe('chase');
    expect(d.target).toBe('p');
    expect(d.goal).toEqual({ x: 3, z: 0 });
  });

  it('grows linearly with aggression: zero never chases, a trickle loses to the prop', () => {
    expect(go(0, prey(40)).mode).toBe('seek');
    expect(go(0.01, prey(40)).mode).toBe('seek');
    expect(go(0, prey(40), false).mode).toBe('wander');
  });

  it('can hunt the player', () => {
    const d = go(0.5, prey(40, { id: '0' }));
    expect(d.target).toBe('0');
  });

  it('never hunts an equal-size or dead hole', () => {
    expect(go(1, prey(40, { growth: { radius: 2.7, score: 40, tier: 0 } })).mode).toBe('seek');
    expect(go(1, prey(40, { alive: false })).mode).toBe('seek');
  });

  it('does not hunt anyone during the opening grace, then does', () => {
    const at = (elapsed: number) =>
      decide(input({ self: big, holes: [big, prey(40)], aggression: 1, prop, elapsed }), rivalRng(1)).mode;
    expect(at(0)).toBe('seek');
    expect(at(OPENING_GRACE - 0.01)).toBe('seek');
    expect(at(OPENING_GRACE)).toBe('chase');
  });

  it('flees before it chases', () => {
    const threat = hole('huge', 0, 4, 4);
    const d = decide(input({ self: big, holes: [big, prey(40), threat], aggression: 1 }), rivalRng(1));
    expect(d.mode).toBe('flee');
    expect(d.target).toBe('huge');
  });
});
