import { describe, expect, it } from 'vitest';
import {
  assertRivalConfig,
  DEFAULT_RIVAL_CONFIG,
  MAX_HOLES,
  MAX_RIVALS,
  type RivalConfig,
  sanitizeRivalConfig,
} from '../rivals.js';

const withField = (patch: Partial<RivalConfig>): RivalConfig => ({ ...DEFAULT_RIVAL_CONFIG, ...patch });

describe('defaults and limits', () => {
  it('are 3 / 0.5 / 0.65 with at most 7 rivals and 8 holes', () => {
    expect(DEFAULT_RIVAL_CONFIG).toEqual({ count: 3, aggression: 0.5, speed: 0.65 });
    expect(MAX_RIVALS).toBe(7);
    expect(MAX_HOLES).toBe(8);
    expect(() => assertRivalConfig(DEFAULT_RIVAL_CONFIG)).not.toThrow();
  });
});

describe('assertRivalConfig', () => {
  it.each([
    ['count', { count: 8 }],
    ['count', { count: -1 }],
    ['count', { count: 2.5 }],
    ['count', { count: Number.NaN }],
    ['aggression', { aggression: -0.1 }],
    ['aggression', { aggression: 1.01 }],
    ['speed', { speed: 0 }],
    ['speed', { speed: 1.3 }],
    ['speed', { speed: Number.POSITIVE_INFINITY }],
  ])('throws naming %s for %j', (field, patch) => {
    expect(() => assertRivalConfig(withField(patch))).toThrow(field);
  });

  it('accepts the edges', () => {
    for (const patch of [{ count: 0 }, { count: 7 }, { aggression: 0 }, { aggression: 1 }, { speed: 1.25 }]) {
      expect(() => assertRivalConfig(withField(patch))).not.toThrow();
    }
  });
});

describe('sanitizeRivalConfig', () => {
  const clean = (raw: Parameters<typeof sanitizeRivalConfig>[0]) => sanitizeRivalConfig(raw, DEFAULT_RIVAL_CONFIG);

  it('keeps the base for an empty object', () => {
    expect(clean({})).toEqual(DEFAULT_RIVAL_CONFIG);
  });

  it('clamps and rounds the count', () => {
    expect(clean({ count: 99 }).count).toBe(7);
    expect(clean({ count: -3 }).count).toBe(0);
    expect(clean({ count: 2.6 }).count).toBe(3);
    expect(clean({ count: Number.NaN }).count).toBe(3);
  });

  it('clamps aggression and speed', () => {
    expect(clean({ aggression: 5 }).aggression).toBe(1);
    expect(clean({ aggression: -1 }).aggression).toBe(0);
    expect(clean({ speed: 9 }).speed).toBe(1.25);
    expect(clean({ speed: 0 }).speed).toBe(0.1);
    expect(clean({ speed: Number.NEGATIVE_INFINITY }).speed).toBe(DEFAULT_RIVAL_CONFIG.speed);
  });

  it('always yields a valid config without throwing', () => {
    const nasty = [Number.NaN, Number.POSITIVE_INFINITY, -1e9, 1e9, 0, undefined];
    for (const count of nasty) {
      for (const speed of nasty) {
        expect(() => assertRivalConfig(clean({ count, aggression: count, speed }))).not.toThrow();
      }
    }
  });
});
