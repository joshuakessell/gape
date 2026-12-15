// The one live DPR governor and the glue around it: start ratio from the device, the transition hook
// and the suppression rule. The pure policy lives in quality.ts.
import { disturbGovernor, makeGovernor, parseStoredTier, recoveredStartTier, type Governor, type Sample, startTier, stepGovernor } from './dprGovernor';
import type { Screen } from '../game/store';

/** The two Storage methods used here, so tests can pass plain fakes. */
export interface TierStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** What the start ratio depends on; passed in so tests can use fakes. */
export interface DeviceEnv {
  devicePixelRatio: number;
  storage: TierStorage | null;
}

/** The remembered settled tier lives under this localStorage key. */
export const DPR_STORAGE_KEY = 'gape.dpr';

function browserStorage(): TierStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The running browser's device pixel ratio and storage. */
export function deviceEnv(): DeviceEnv {
  return { devicePixelRatio: window.devicePixelRatio || 1, storage: browserStorage() };
}

function readStored(storage: TierStorage | null): number | null {
  try {
    return parseStoredTier(storage?.getItem(DPR_STORAGE_KEY) ?? null);
  } catch {
    return null;
  }
}

/** The canvas start ratio: the largest tier the device allows, lowered to a valid remembered tier. */
export function readStartDpr(env: DeviceEnv): number {
  return startTier(env.devicePixelRatio, readStored(env.storage)).tier;
}

/** Remembers the settled tier for the next load; storage failures are swallowed. */
export function persistTier(tier: number, storage: TierStorage | null): void {
  try {
    storage?.setItem(DPR_STORAGE_KEY, String(tier));
  } catch {
    // Private mode or a full quota: the tier just is not remembered.
  }
}

let live: Governor | null = null;

function startArgs(): [number, number | null] {
  const env = deviceEnv();
  return [env.devicePixelRatio, readStored(env.storage)];
}

/** The live governor, created from the device on first use. */
export function liveGovernor(): Governor {
  live ??= makeGovernor(startTier(...startArgs()));
  return live;
}

/** Replaces the live governor (tests, and the next page load starting fresh). */
export function resetQuality(): void {
  live = null;
}

/** The tier the canvas is rendering at now, for the DEV readout. */
export function currentDpr(): number {
  return liveGovernor().tier;
}

/**
 * Feeds one frame to the live governor. A step down is applied through setDpr and remembered; on a frame that
 * does not step, a session that has proven healthy remembers a start tier one step higher for the next load.
 */
export function feedGovernor(sample: Sample, setDpr: (tier: number) => void): void {
  const g = liveGovernor();
  if (stepGovernor(g, sample)) {
    setDpr(g.tier);
    persistTier(g.tier, deviceEnv().storage);
    return;
  }
  const up = recoveredStartTier(g);
  if (up !== null) persistTier(up, deviceEnv().storage);
}

/** A transition happened (round start, resume, rotation, model swap): ignore frames for a moment. */
export function disturbQuality(nowMs: number): void {
  disturbGovernor(liveGovernor(), nowMs);
}

/** Frames only count while a round is being played on a visible page. */
export function isSuppressed(state: { screen: Screen; hidden: boolean }): boolean {
  return state.screen !== 'playing' || state.hidden;
}
