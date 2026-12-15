import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseStoredTier } from '../scene/quality';
import {
  DPR_STORAGE_KEY,
  disturbQuality,
  isSuppressed,
  liveGovernor,
  persistTier,
  readStartDpr,
  resetQuality,
  type TierStorage,
} from '../scene/qualityState';

function fake(value: string | null): TierStorage {
  return { getItem: () => value, setItem: () => undefined };
}

const throwing: TierStorage = {
  getItem: () => {
    throw new Error('denied');
  },
  setItem: () => {
    throw new Error('denied');
  },
};

describe('parseStoredTier', () => {
  it.each([
    ['2', 2],
    ['1.5', 1.5],
    ['1.25', 1.25],
  ])('accepts %s', (raw, tier) => expect(parseStoredTier(raw)).toBe(tier));

  it.each(['3', '1.4', 'abc', '', ' 1.5', '1.50', null])('rejects %j', (raw) => {
    expect(parseStoredTier(raw)).toBeNull();
  });
});

describe('readStartDpr', () => {
  it('starts at a remembered lower tier', () => {
    expect(readStartDpr({ devicePixelRatio: 3, storage: fake('1.5') })).toBe(1.5);
  });

  it('ignores a remembered tier above what the device allows', () => {
    expect(readStartDpr({ devicePixelRatio: 1.5, storage: fake('2') })).toBe(1.5);
  });

  it('ignores garbage, missing and throwing storage', () => {
    expect(readStartDpr({ devicePixelRatio: 3, storage: fake('9') })).toBe(2);
    expect(readStartDpr({ devicePixelRatio: 3, storage: throwing })).toBe(2);
    expect(readStartDpr({ devicePixelRatio: 3, storage: null })).toBe(2);
  });
});

describe('persistTier', () => {
  it('writes the tier under gape.dpr', () => {
    const written: Record<string, string> = {};
    persistTier(1.25, { getItem: () => null, setItem: (k, v) => void (written[k] = v) });
    expect(written).toEqual({ 'gape.dpr': '1.25' });
    expect(DPR_STORAGE_KEY).toBe('gape.dpr');
  });

  it('swallows a failing write and a missing storage', () => {
    expect(() => persistTier(1.5, throwing)).not.toThrow();
    expect(() => persistTier(1.5, null)).not.toThrow();
  });
});

describe('isSuppressed', () => {
  it('is false only for a visible round in play', () => {
    expect(isSuppressed({ screen: 'playing', hidden: false })).toBe(false);
    expect(isSuppressed({ screen: 'playing', hidden: true })).toBe(true);
    for (const screen of ['title', 'paused', 'results'] as const) {
      expect(isSuppressed({ screen, hidden: false })).toBe(true);
    }
  });
});

describe('disturbQuality', () => {
  beforeEach(() => {
    resetQuality();
    Object.defineProperty(globalThis, 'window', { value: { devicePixelRatio: 2 }, configurable: true });
  });

  afterEach(() => Reflect.deleteProperty(globalThis, 'window'));

  it('resets the live window and holds counting for 1.5 s', () => {
    const g = liveGovernor();
    g.frames = 40;
    g.sumMs = 1000;
    disturbQuality(5000);
    expect(g.frames).toBe(0);
    expect(g.settleUntil).toBe(6500);
  });
});
