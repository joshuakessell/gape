// The one live DPR governor and the glue around it: start ratio from the device, the transition hook
// and the suppression rule. The pure policy lives in quality.ts.
import { disturbGovernor, makeGovernor, startTier, type Governor } from './quality';
import type { Screen } from '../game/store';

/** What the start ratio depends on; passed in so tests can use fakes. */
export interface DeviceEnv {
  devicePixelRatio: number;
  storage: unknown;
}

/** The running browser's device pixel ratio and storage. */
export function deviceEnv(): DeviceEnv {
  return { devicePixelRatio: window.devicePixelRatio || 1, storage: null };
}

/** The canvas start ratio: the largest tier the device allows. */
export function readStartDpr(env: DeviceEnv): number {
  return startTier(env.devicePixelRatio, null).tier;
}

let live: Governor | null = null;

/** The live governor, created from the device on first use. */
export function liveGovernor(): Governor {
  live ??= makeGovernor(startTier(deviceEnv().devicePixelRatio, null));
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

/** A transition happened (round start, resume, rotation, model swap): ignore frames for a moment. */
export function disturbQuality(nowMs: number): void {
  disturbGovernor(liveGovernor(), nowMs);
}

/** Frames only count while a round is being played on a visible page. */
export function isSuppressed(state: { screen: Screen; hidden: boolean }): boolean {
  return state.screen !== 'playing' || state.hidden;
}
