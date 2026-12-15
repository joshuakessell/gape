import { DEFAULT_RIVAL_CONFIG, OPENING_GRACE } from '@gape/shared';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { stepGame } from '../game/gameLoop';
import { rivals } from '../game/holes';
import { round, startRound, toTitle } from '../game/session';
import {
  applyRivalOverrides,
  currentRivalConfig,
  graceSeconds,
  readGraceOverride,
  readUrlOverrides,
  setGraceSeconds,
  setRivalConfig,
} from '../game/rivalTuning';
import { bootPhysics } from './physicsKit';

const DT = 1 / 60;
const config = (over: Partial<typeof DEFAULT_RIVAL_CONFIG>) => ({ ...DEFAULT_RIVAL_CONFIG, ...over });

beforeAll(bootPhysics);
afterEach(() => {
  round.state = { ...round.state, status: 'ended' };
  toTitle();
  setRivalConfig(config({ count: 0 }));
  setGraceSeconds(OPENING_GRACE);
});

describe('URL overrides', () => {
  it('reads the three keys in a DEV build only', () => {
    expect(readUrlOverrides('?rivals=5&aggr=0.8&speed=1', true)).toEqual({ count: 5, aggression: 0.8, speed: 1 });
    expect(readUrlOverrides('?rivals=5&aggr=0.8&speed=1', false)).toEqual({});
    expect(readUrlOverrides('?speed=0.4', true)).toEqual({ speed: 0.4 });
  });

  it('clamps garbage and huge values and ignores a production query', () => {
    setRivalConfig(config({ count: 3, aggression: 0.3 }));
    applyRivalOverrides('?rivals=99&aggr=abc', true);
    expect(currentRivalConfig()).toMatchObject({ count: 7, aggression: 0.3 });
    applyRivalOverrides('?rivals=5', false);
    expect(currentRivalConfig().count).toBe(7);
  });

  it('rejects an invalid config in code and keeps the old one', () => {
    setRivalConfig(config({ count: 2 }));
    expect(() => setRivalConfig(config({ count: 8 }))).toThrow(/count/);
    expect(currentRivalConfig().count).toBe(2);
  });
});

describe('?grace= override', () => {
  it('reads only in a DEV build and ignores an empty value', () => {
    expect(readGraceOverride('?grace=3', true)).toBe(3);
    expect(readGraceOverride('?grace=3', false)).toBeUndefined();
    expect(readGraceOverride('?grace=', true)).toBeUndefined();
    expect(readGraceOverride('?rivals=2', true)).toBeUndefined();
  });

  it('shortens the grace, clamped to 0..OPENING_GRACE, ignoring garbage and production', () => {
    applyRivalOverrides('?grace=0', true);
    expect(graceSeconds()).toBe(0);
    applyRivalOverrides('?grace=-5', true);
    expect(graceSeconds()).toBe(0);
    applyRivalOverrides('?grace=999', true);
    expect(graceSeconds()).toBe(OPENING_GRACE);
    applyRivalOverrides('?grace=4', true);
    applyRivalOverrides('?grace=abc', true);
    expect(graceSeconds()).toBe(4);
    applyRivalOverrides('?grace=1', false);
    expect(graceSeconds()).toBe(4);
  });

  it('lets a rival swallow the player at once when the grace is 0', () => {
    setRivalConfig(config({ count: 1 }));
    setGraceSeconds(0);
    startRound();
    rivals[0]!.pos = { x: 0, z: 0 };
    rivals[0]!.growth = { radius: 2.7, tier: 2, score: 100 };
    stepGame(DT);
    expect(round.state.endReason).toBe('swallowed');
  });
});

describe('empty overrides', () => {
  it('treats an empty value as absent, not zero', () => {
    expect(readUrlOverrides('?rivals=&speed=', true)).toEqual({});
  });
});

describe('next-round behaviour', () => {
  it('a count change applies on the next round only', () => {
    setRivalConfig(config({ count: 5 }));
    startRound();
    expect(rivals).toHaveLength(5);
    setRivalConfig(config({ count: 2 }));
    expect(rivals).toHaveLength(5);
    round.state = { ...round.state, status: 'ended' };
    startRound();
    expect(rivals).toHaveLength(2);
  });

  // The largest one-frame move of any rival over 60 frames.
  function maxMove(): number {
    let max = 0;
    for (let i = 0; i < 60; i++) {
      const before = rivals.map((r) => ({ ...r.pos }));
      stepGame(DT);
      rivals.forEach((r, k) => {
        max = Math.max(max, Math.hypot(r.pos.x - before[k]!.x, r.pos.z - before[k]!.z));
      });
    }
    return max;
  }

  it('the speed factor scales a rival against the player at the same radius, from the next round', () => {
    setRivalConfig(config({ count: 3, speed: 1 }));
    startRound();
    expect(maxMove()).toBeCloseTo(12 / 60, 6);
    setRivalConfig(config({ count: 3, speed: 0.5 }));
    expect(maxMove()).toBeCloseTo(12 / 60, 6);
    round.state = { ...round.state, status: 'ended' };
    startRound();
    expect(maxMove()).toBeCloseTo(6 / 60, 6);
  });
});
