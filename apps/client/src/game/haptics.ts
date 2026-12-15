// Optional vibration. iOS Safari has no navigator.vibrate, which is fine.

/** One short tap at each stage-up, well under 100 ms. */
export const STAGE_UP_BUZZ_MS = 40;

/** Vibrate for ms where the browser supports it; otherwise do nothing. */
export function buzz(ms: number): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  navigator.vibrate(ms);
}
