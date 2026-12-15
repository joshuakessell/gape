import { describe, expect, it } from 'vitest';
import {
  DPR_WINDOW_FRAMES,
  disturbGovernor,
  makeGovernor,
  startTier,
  stepGovernor,
  type Governor,
} from '../scene/quality';

interface Burst {
  frames: number;
  frameMs: number;
  t0: number;
  suppressed?: boolean;
}

/** Feeds a burst of frames 16 ms apart and returns how many of them stepped the tier. */
function feed(g: Governor, burst: Burst): number {
  let stepped = 0;
  for (let i = 0; i < burst.frames; i++) {
    const nowMs = burst.t0 + i * 16;
    const sample = { frameMs: burst.frameMs, nowMs, suppressed: burst.suppressed ?? false };
    if (stepGovernor(g, sample)) stepped += 1;
  }
  return stepped;
}

const W = DPR_WINDOW_FRAMES;

const fresh = () => makeGovernor({ tier: 2, fixed: false });

describe('startTier', () => {
  it.each([
    [3, 2],
    [2, 2],
    [1.75, 1.5],
    [1.3, 1.25],
  ])('device %s starts at %s and can adapt', (ratio, tier) => {
    expect(startTier(ratio, null)).toEqual({ tier, fixed: false });
  });

  it.each([1, 1.2])('device %s keeps its own ratio and never adapts', (ratio) => {
    expect(startTier(ratio, null)).toEqual({ tier: ratio, fixed: true });
  });

  it('lets a stored tier lower the start but never raise it', () => {
    expect(startTier(3, 1.5).tier).toBe(1.5);
    expect(startTier(1.5, 2).tier).toBe(1.5);
  });
});

describe('stepGovernor', () => {
  it('steps down exactly on the frame that completes a slow window', () => {
    const g = fresh();
    expect(feed(g, { frames: W - 1, frameMs: 25, t0: 0 })).toBe(0);
    expect(g.tier).toBe(2);
    expect(stepGovernor(g, { frameMs: 25, nowMs: 5000, suppressed: false })).toBe(true);
    expect(g.tier).toBe(1.5);
  });

  it('does not step on a fast window', () => {
    const g = fresh();
    expect(feed(g, { frames: W, frameMs: 19, t0: 0 })).toBe(0);
    expect(g.tier).toBe(2);
  });

  it('limits steps to one per 3 s and stops at the floor', () => {
    const g = fresh();
    expect(feed(g, { frames: W, frameMs: 25, t0: 0 })).toBe(1);
    expect(g.tier).toBe(1.5);
    // The step landed at 1424 ms; the settle ends at 2924 ms and this window completes at 4348 ms, inside the cooldown.
    expect(feed(g, { frames: W, frameMs: 25, t0: 2924 })).toBe(0);
    expect(g.tier).toBe(1.5);
    expect(feed(g, { frames: W, frameMs: 25, t0: 4500 })).toBe(1);
    expect(g.tier).toBe(1.25);
    expect(feed(g, { frames: W * 3, frameMs: 40, t0: 9000 })).toBe(0);
    expect(g.tier).toBe(1.25);
  });

  it('ignores outliers, suppressed frames and frames inside the settle time', () => {
    const g = fresh();
    expect(feed(g, { frames: W, frameMs: 300, t0: 0 })).toBe(0);
    expect(feed(g, { frames: W, frameMs: 25, t0: 0, suppressed: true })).toBe(0);
    g.settleUntil = 10_000;
    expect(feed(g, { frames: W, frameMs: 25, t0: 0 })).toBe(0);
    expect(g.frames).toBe(0);
  });

  it('never steps when fixed', () => {
    const g = makeGovernor({ tier: 1, fixed: true });
    expect(feed(g, { frames: W * 3, frameMs: 40, t0: 0 })).toBe(0);
    expect(g.tier).toBe(1);
  });

  it('never goes back up once stepped', () => {
    const g = fresh();
    feed(g, { frames: W, frameMs: 25, t0: 0 });
    for (let w = 0; w < 1000; w++) feed(g, { frames: W, frameMs: 5, t0: 10_000 + w * 2000 });
    expect(g.tier).toBe(1.5);
  });
});

describe('disturbGovernor', () => {
  it('discards a half-full window and holds counting for the settle time', () => {
    const g = fresh();
    feed(g, { frames: 40, frameMs: 25, t0: 0 });
    disturbGovernor(g, 1000);
    expect(g.frames).toBe(0);
    expect(g.settleUntil).toBe(2500);
    expect(stepGovernor(g, { frameMs: 25, nowMs: 2400, suppressed: false })).toBe(false);
    expect(g.frames).toBe(0);
    stepGovernor(g, { frameMs: 25, nowMs: 2500, suppressed: false });
    expect(g.frames).toBe(1);
  });
});
