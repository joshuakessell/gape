/** The longest the boot waits for an idle moment: a phone that renders every frame may never go idle. */
export const BOOT_IDLE_TIMEOUT_MS = 1000;

/** The two timers the boot can use, so a test can pass fakes. */
export interface BootTimers {
  requestIdleCallback?: (callback: () => void, options: { timeout: number }) => unknown;
  setTimeout: (callback: () => void, ms: number) => unknown;
}

/** Run `boot` once the Title has painted: at the next idle moment, but never later than the idle timeout. */
export function scheduleBoot(boot: () => void, timers: BootTimers): void {
  if (typeof timers.requestIdleCallback === 'function') timers.requestIdleCallback(boot, { timeout: BOOT_IDLE_TIMEOUT_MS });
  else timers.setTimeout(boot, 0);
}
