import { describe, expect, it, vi } from 'vitest';
import { playWhenReady } from '../game/physicsBoot';
import { getHud } from '../game/store';
import { createPhysics, isPhysicsReady, physicsStats } from '../physics/world';
import { loadRapier } from '../physics/rapierLoader';

// Its own file because vi.mock applies to the whole file: each mocked step fails on its
// first call only, so the retry after it is real.
vi.mock('../physics/propBodies', async (importOriginal) => {
  const real = await importOriginal<typeof import('../physics/propBodies')>();
  let calls = 0;
  return {
    ...real,
    createPropBodies: (...args: Parameters<typeof real.createPropBodies>) => {
      if (calls++ === 0) throw new Error('out of memory');
      return real.createPropBodies(...args);
    },
  };
});

vi.mock('../game/session', async (importOriginal) => {
  const real = await importOriginal<typeof import('../game/session')>();
  let calls = 0;
  return {
    ...real,
    startRound: () => {
      if (calls++ === 0) throw new Error('reset blew up');
      real.startRound();
    },
  };
});

describe('a failed world build', () => {
  it('frees the half-built world, leaves no engine state, and the retry builds cleanly', async () => {
    const R = await loadRapier();
    let freed = 0;
    class Counting extends R.World {
      override free(): void {
        freed += 1;
        super.free();
      }
    }
    expect(() => createPhysics({ ...R, World: Counting } as typeof R)).toThrow('out of memory');
    expect(freed).toBe(1);
    expect(isPhysicsReady()).toBe(false);
    expect(physicsStats()).toMatchObject({ ready: false, ringRadius: 0 });

    createPhysics(R);
    expect(isPhysicsReady()).toBe(true);
    expect(freed).toBe(1);
  });
});

describe('a failed first round start', () => {
  it('shows the error state instead of rejecting, and the next Play starts the round', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await expect(playWhenReady()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(getHud()).toMatchObject({ physics: 'error', playPending: false, screen: 'title' });

    await playWhenReady();
    expect(getHud()).toMatchObject({ physics: 'ready', playPending: false, screen: 'playing' });
    warn.mockRestore();
  });
});
