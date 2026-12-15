// Pure DPR governor: a one-way state machine that steps the canvas resolution down when frames stay slow.
// Within a session the tier never goes back up (no flicker); a healthy session only raises the remembered
// start tier by one step for the next load. No React, three or DOM here so the whole policy is
// unit-testable (UI-SPEC Adaptive quality).

/** Allowed canvas pixel ratios, best first. */
export const DPR_TIERS: readonly number[] = [2, 1.5, 1.25];
/** Counted frames per decision window. */
export const DPR_WINDOW_FRAMES = 90;
/** A window is never slow below this many milliseconds per frame (the floor of the threshold). */
export const DPR_SLOW_MS = 20;
/**
 * A window is slow only if it also averages above this multiple of the best frame time the device has shown,
 * so a display capped at 30 fps (about 33 ms a frame whatever the load) is not punished for its cadence.
 */
export const DPR_CADENCE_FACTOR = 1.2;
/** Shorter frames are duplicate or coalesced callbacks, not the display's cadence. */
export const DPR_MIN_FRAME_MS = 4;
/** Consecutive fast windows at one tier that make a session healthy enough to raise the remembered start tier. */
export const DPR_RECOVER_WINDOWS = 10;
/** Minimum time between two steps. */
export const DPR_COOLDOWN_MS = 3000;
/** Frames this long after a round start, resume, rotation or step are not counted. */
export const DPR_SETTLE_MS = 1500;
/** Frames longer than this are hitches from outside the game and are not counted. */
export const DPR_OUTLIER_MS = 250;

/** Governor state, mutated in place each frame so the hot path allocates nothing. */
export interface Governor {
  tier: number;
  /** The best tier this device allows; the remembered start tier may recover up to it. */
  base: number;
  /** A screen under the lowest tier uses its own ratio and never adapts. */
  fixed: boolean;
  /** The shortest plausible frame seen so far: the display's cadence. */
  bestMs: number;
  /** Consecutive fast windows at the current tier. */
  healthyWindows: number;
  /** The start tier was already raised once for this tier. */
  recovered: boolean;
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

/** The start tier for a device, optionally lowered to a remembered tier; `base` is the best the device allows. */
export function startTier(deviceRatio: number, stored: number | null): { tier: number; base: number; fixed: boolean } {
  if (deviceRatio < LOWEST_TIER) return { tier: deviceRatio, base: deviceRatio, fixed: true };
  const cap = Math.min(deviceRatio, HIGHEST_TIER);
  const base = DPR_TIERS.find((t) => t <= cap) ?? LOWEST_TIER;
  const tier = stored !== null && stored <= base ? stored : base;
  return { tier, base, fixed: false };
}

export function makeGovernor(start: { tier: number; base?: number; fixed: boolean }): Governor {
  return {
    tier: start.tier,
    base: start.base ?? start.tier,
    fixed: start.fixed,
    bestMs: Number.POSITIVE_INFINITY,
    healthyWindows: 0,
    recovered: false,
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

/** The mean frame time above which a window is slow: the floor, or 1.2 times the display's own cadence if that is longer. */
export function slowThresholdMs(g: Governor): number {
  return Number.isFinite(g.bestMs) ? Math.max(DPR_SLOW_MS, g.bestMs * DPR_CADENCE_FACTOR) : DPR_SLOW_MS;
}

/** Every plausible frame, counted or not, teaches the governor the display's cadence (the Title runs at full rate). */
function learnCadence(g: Governor, frameMs: number): void {
  if (frameMs >= DPR_MIN_FRAME_MS && frameMs <= DPR_OUTLIER_MS) g.bestMs = Math.min(g.bestMs, frameMs);
}

function closeWindow(g: Governor, nowMs: number): boolean {
  const slow = g.sumMs / g.frames > slowThresholdMs(g);
  const next = nextTier(g);
  const cooled = nowMs - g.lastStepAt >= DPR_COOLDOWN_MS;
  resetWindow(g);
  g.healthyWindows = slow ? 0 : g.healthyWindows + 1;
  if (!slow || next === null || !cooled) return false;
  g.tier = next;
  g.healthyWindows = 0;
  g.recovered = false;
  g.lastStepAt = nowMs;
  g.settleUntil = nowMs + DPR_SETTLE_MS;
  return true;
}

/** Feeds one frame; returns true only on the frame that stepped the tier down. */
export function stepGovernor(g: Governor, s: Sample): boolean {
  learnCadence(g, s.frameMs);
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

/**
 * The tier to remember for the next load once this session has proven healthy at a tier below the device's best:
 * one step up, offered once per tier. The live tier never changes (no flicker); if the next load is slow again it
 * steps down and remembers that.
 */
export function recoveredStartTier(g: Governor): number | null {
  if (g.fixed || g.recovered || g.healthyWindows < DPR_RECOVER_WINDOWS || g.tier >= g.base) return null;
  const up = DPR_TIERS[DPR_TIERS.indexOf(g.tier) - 1];
  if (up === undefined || up > g.base) return null;
  g.recovered = true;
  return up;
}
