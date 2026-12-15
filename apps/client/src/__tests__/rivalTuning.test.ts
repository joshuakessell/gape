import { DEFAULT_RIVAL_CONFIG } from '@gape/shared';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { stepGame } from '../game/gameLoop';
import { rivals } from '../game/holes';
import { round, startRound, toTitle } from '../game/session';
import { applyRivalOverrides, currentRivalConfig, readUrlOverrides, setRivalConfig } from '../game/rivalTuning';
import { bootPhysics } from './physicsKit';

const DT = 1 / 60;
const config = (over: Partial<typeof DEFAULT_RIVAL_CONFIG>) => ({ ...DEFAULT_RIVAL_CONFIG, ...over });

beforeAll(bootPhysics);
afterEach(() => {
  round.state = { ...round.state, status: 'ended' };
  toTitle();
  setRivalConfig(config({ count: 0 }));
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
