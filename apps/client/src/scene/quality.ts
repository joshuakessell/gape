// Pure DPR governor: a one-way state machine that steps the canvas resolution down when frames stay slow.
// No React, three or DOM here so the whole policy is unit-testable (UI-SPEC Adaptive quality).

/** Allowed canvas pixel ratios, best first. */
export const DPR_TIERS: readonly number[] = [2, 1.5, 1.25];
/** Counted frames per decision window. */
export const DPR_WINDOW_FRAMES = 90;
/** A window averaging above this many milliseconds per frame is slow. */
export const DPR_SLOW_MS = 20;
/** Minimum time between two steps. */
export const DPR_COOLDOWN_MS = 3000;
/** Frames this long after a round start, resume, rotation or step are not counted. */
export const DPR_SETTLE_MS = 1500;
/** Frames longer than this are hitches from outside the game and are not counted. */
export const DPR_OUTLIER_MS = 250;

/** Governor state, mutated in place each frame so the hot path allocates nothing. */
export interface Governor {
  tier: number;
  /** A screen under the lowest tier uses its own ratio and never adapts. */
  fixed: boolean;
  frames: number;
  sumMs: number;
  lastStepAt: number;
  settleUntil: number;
}

/** One frame as the driver sees it. */
export interface Sample {
  frameMs: number;
  nowMs: number;
  suppressed: boolean;
}

const LOWEST_TIER = DPR_TIERS[DPR_TIERS.length - 1] ?? 1.25;
const HIGHEST_TIER = DPR_TIERS[0] ?? 2;

/** Only the exact strings of the three tiers are accepted; anything else is ignored. */
export function parseStoredTier(raw: string | null): number | null {
  const tier = DPR_TIERS.find((t) => String(t) === raw);
  return tier ?? null;
}

/** The start tier for a device, optionally lowered to a remembered tier. */
export function startTier(deviceRatio: number, stored: number | null): { tier: number; fixed: boolean } {
  if (deviceRatio < LOWEST_TIER) return { tier: deviceRatio, fixed: true };
  const cap = Math.min(deviceRatio, HIGHEST_TIER);
  const base = DPR_TIERS.find((t) => t <= cap) ?? LOWEST_TIER;
  const tier = stored !== null && stored <= base ? stored : base;
  return { tier, fixed: false };
}

export function makeGovernor(start: { tier: number; fixed: boolean }): Governor {
  return {
    tier: start.tier,
    fixed: start.fixed,
    frames: 0,
    sumMs: 0,
    lastStepAt: Number.NEGATIVE_INFINITY,
    settleUntil: 0,
  };
}

function resetWindow(g: Governor): void {
  g.frames = 0;
  g.sumMs = 0;
}

function nextTier(g: Governor): number | null {
  const i = DPR_TIERS.indexOf(g.tier);
  return i < 0 ? null : (DPR_TIERS[i + 1] ?? null);
}

function isCounted(g: Governor, s: Sample): boolean {
  if (g.fixed || s.suppressed) return false;
  return s.frameMs <= DPR_OUTLIER_MS && s.nowMs >= g.settleUntil;
}

function closeWindow(g: Governor, nowMs: number): boolean {
  const slow = g.sumMs / g.frames > DPR_SLOW_MS;
  const next = nextTier(g);
  const cooled = nowMs - g.lastStepAt >= DPR_COOLDOWN_MS;
  resetWindow(g);
  if (!slow || next === null || !cooled) return false;
  g.tier = next;
  g.lastStepAt = nowMs;
  g.settleUntil = nowMs + DPR_SETTLE_MS;
  return true;
}

/** Feeds one frame; returns true only on the frame that stepped the tier down. */
export function stepGovernor(g: Governor, s: Sample): boolean {
  if (!isCounted(g, s)) return false;
  g.frames += 1;
  g.sumMs += s.frameMs;
  return g.frames >= DPR_WINDOW_FRAMES && closeWindow(g, s.nowMs);
}

/** A transition (round start, resume, rotation, model swap): discard the window and wait out the settle time. */
export function disturbGovernor(g: Governor, nowMs: number): void {
  g.settleUntil = Math.max(g.settleUntil, nowMs + DPR_SETTLE_MS);
  resetWindow(g);
}
