import { describe, expect, it, vi } from 'vitest';
import { BOOT_IDLE_TIMEOUT_MS, scheduleBoot } from '../game/scheduleBoot';

describe('scheduleBoot', () => {
  it('waits for idle but passes a timeout so a busy phone cannot starve the boot', () => {
    const boot = vi.fn();
    const requestIdleCallback = vi.fn();
    const setTimeout = vi.fn();
    scheduleBoot(boot, { requestIdleCallback, setTimeout });
    expect(requestIdleCallback).toHaveBeenCalledWith(boot, { timeout: BOOT_IDLE_TIMEOUT_MS });
    expect(BOOT_IDLE_TIMEOUT_MS).toBeLessThanOrEqual(2000);
    expect(setTimeout).not.toHaveBeenCalled();
  });

  it('falls back to a zero-delay timer without requestIdleCallback', () => {
    const boot = vi.fn();
    const setTimeout = vi.fn();
    scheduleBoot(boot, { setTimeout });
    expect(setTimeout).toHaveBeenCalledWith(boot, 0);
  });
});
