import { describe, expect, it, vi } from 'vitest';
import { playWhenReady } from '../game/physicsBoot';
import { getHud } from '../game/store';

// Its own file because vi.mock applies to the whole file: the first load fails, later ones are real.
vi.mock('../physics/rapierLoader', async (importOriginal) => {
  const real = await importOriginal<typeof import('../physics/rapierLoader')>();
  let calls = 0;
  return {
    ...real,
    loadRapier: () => (calls++ === 0 ? Promise.reject(new Error('chunk failed')) : real.loadRapier()),
  };
});

describe('a failed engine load', () => {
  it('shows the error state, then the next Play retries and starts the round', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await playWhenReady();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(getHud()).toMatchObject({ physics: 'error', playPending: false, screen: 'title' });

    await playWhenReady();
    expect(getHud()).toMatchObject({ physics: 'ready', playPending: false, screen: 'playing' });
    warn.mockRestore();
  });
});
