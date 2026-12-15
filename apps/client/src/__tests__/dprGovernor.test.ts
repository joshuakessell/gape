import { describe, expect, it } from 'vitest';
import {
  DPR_RECOVER_WINDOWS,
  DPR_WINDOW_FRAMES,
  disturbGovernor,
  makeGovernor,
  recoveredStartTier,
  slowThresholdMs,
  startTier,
  stepGovernor,
  type Governor,
} from '../scene/dprGovernor';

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

/** A 2x device on a 60 Hz display that has already shown a 16 ms frame (the Title runs at full rate). */
const fresh = (): Governor => {
  const g = makeGovernor({ tier: 2, fixed: false });
  g.bestMs = 16;
  return g;
};

describe('startTier', () => {
  it.each([
    [3, 2],
    [2, 2],
    [1.75, 1.5],
    [1.3, 1.25],
  ])('device %s starts at %s and can adapt', (ratio, tier) => {
    expect(startTier(ratio, null)).toMatchObject({ tier, fixed: false });
  });

  it.each([1, 1.2])('device %s keeps its own ratio and never adapts', (ratio) => {
    expect(startTier(ratio, null)).toMatchObject({ tier: ratio, fixed: true });
  });

  it('reports the best tier the device allows as its base', () => {
    expect(startTier(3, 1.5)).toEqual({ tier: 1.5, base: 2, fixed: false });
    expect(startTier(1.75, null).base).toBe(1.5);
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

describe('slow threshold relative to the display cadence', () => {
  it('is 20 ms on a 60 Hz or faster display', () => {
    const g = makeGovernor({ tier: 2, fixed: false });
    expect(slowThresholdMs(g)).toBe(20);
    g.bestMs = 16.7;
    expect(slowThresholdMs(g)).toBeCloseTo(20, 1);
    g.bestMs = 8.3;
    expect(slowThresholdMs(g)).toBe(20);
  });

  it('is 1.2 times the cadence on a display that never delivers a frame under 33 ms', () => {
    const g = makeGovernor({ tier: 2, fixed: false });
    g.bestMs = 33.3;
    expect(slowThresholdMs(g)).toBeCloseTo(40, 1);
  });

  it('learns the cadence from every plausible frame, suppressed or not, and ignores glitches and hitches', () => {
    const g = makeGovernor({ tier: 2, fixed: false });
    feed(g, { frames: 5, frameMs: 33.3, t0: 0, suppressed: true });
    expect(g.bestMs).toBeCloseTo(33.3, 6);
    feed(g, { frames: 2, frameMs: 1, t0: 0, suppressed: true });
    feed(g, { frames: 2, frameMs: 400, t0: 0 });
    expect(g.bestMs).toBeCloseTo(33.3, 6);
    feed(g, { frames: 1, frameMs: 16.7, t0: 0, suppressed: true });
    expect(g.bestMs).toBeCloseTo(16.7, 6);
  });

  it('does not punish a display capped at 30 fps however long it plays', () => {
    const g = makeGovernor({ tier: 2, fixed: false });
    expect(feed(g, { frames: W * 20, frameMs: 33.3, t0: 0 })).toBe(0);
    expect(g.tier).toBe(2);
  });

  it('still steps a capped display that really drops under 25 fps', () => {
    const g = makeGovernor({ tier: 2, fixed: false });
    feed(g, { frames: 10, frameMs: 33.3, t0: 0, suppressed: true });
    expect(feed(g, { frames: W, frameMs: 55, t0: 5000 })).toBe(1);
    expect(g.tier).toBe(1.5);
  });

  it('steps a 60 Hz display that runs at 30 fps because of load', () => {
    const g = makeGovernor({ tier: 2, fixed: false });
    feed(g, { frames: 10, frameMs: 16.7, t0: 0, suppressed: true });
    expect(feed(g, { frames: W, frameMs: 33.3, t0: 5000 })).toBe(1);
  });
});

describe('recoveredStartTier', () => {
  const lowered = (): Governor => {
    const g = makeGovernor({ tier: 1.25, base: 2, fixed: false });
    g.bestMs = 16;
    return g;
  };
  const healthy = (g: Governor, windows: number): void => void feed(g, { frames: W * windows, frameMs: 10, t0: 0 });

  it('offers nothing until the session has been healthy for several windows', () => {
    const g = lowered();
    healthy(g, DPR_RECOVER_WINDOWS - 1);
    expect(recoveredStartTier(g)).toBeNull();
  });

  it('offers the tier one step above after a healthy session, once, and leaves the live tier alone', () => {
    const g = lowered();
    healthy(g, DPR_RECOVER_WINDOWS);
    expect(recoveredStartTier(g)).toBe(1.5);
    expect(recoveredStartTier(g)).toBeNull();
    expect(g.tier).toBe(1.25);
  });

  it('never offers above the device base, for a fixed screen, or at the base already', () => {
    const atBase = makeGovernor({ tier: 2, base: 2, fixed: false });
    healthy(atBase, DPR_RECOVER_WINDOWS + 1);
    expect(recoveredStartTier(atBase)).toBeNull();
    const fixed = makeGovernor({ tier: 1, fixed: true });
    fixed.healthyWindows = 99;
    expect(recoveredStartTier(fixed)).toBeNull();
  });

  it('starts counting again after a slow window', () => {
    const g = lowered();
    healthy(g, DPR_RECOVER_WINDOWS - 1);
    feed(g, { frames: W, frameMs: 30, t0: 100_000 });
    expect(g.healthyWindows).toBe(0);
    expect(recoveredStartTier(g)).toBeNull();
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
