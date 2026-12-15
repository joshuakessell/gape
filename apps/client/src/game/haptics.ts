// Optional vibration. iOS Safari has no navigator.vibrate, which is fine.

/** One short tap at each stage-up, well under 100 ms. */
export const STAGE_UP_BUZZ_MS = 40;

/** One short tap on a frame the player swallowed at least one rival, under 100 ms. */
export const SWALLOW_BUZZ_MS = 40;

/** A longer tap when the player is swallowed and the round ends, still under 100 ms. */
export const SWALLOWED_BUZZ_MS = 80;

/** Vibrate for ms where the browser supports it; otherwise do nothing. */
export function buzz(ms: number): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  navigator.vibrate(ms);
}
