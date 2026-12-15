import { describe, expect, it } from 'vitest';
import { getEpoch, resetGame, round, toTitle } from '../game/session';
import { getHud } from '../game/store';
import { playWhenReady } from '../game/physicsBoot';
import { isPhysicsReady } from '../physics/world';

// One engine per file: the first case must run before anything else boots it.
describe('Play waits for the physics engine', () => {
  it('starts idle, then a Play before the engine is ready loads it and starts the round by itself', async () => {
    expect(getHud()).toMatchObject({ physics: 'idle', playPending: false, screen: 'title' });
    const epoch = getEpoch();

    const first = playWhenReady();
    expect(getHud()).toMatchObject({ physics: 'loading', playPending: true, screen: 'title' });

    // A second tap while loading joins the same load and starts no second round.
    const second = playWhenReady();
    expect(getHud()).toMatchObject({ physics: 'loading', playPending: true, screen: 'title' });

    await Promise.all([first, second]);
    expect(isPhysicsReady()).toBe(true);
    expect(getHud()).toMatchObject({ physics: 'ready', playPending: false, screen: 'playing' });
    expect(getEpoch()).toBe(epoch + 1);
  });

  it('keeps the engine status across Back to Title and a reset', () => {
    round.state = { ...round.state, status: 'ended' };
    toTitle();
    expect(getHud()).toMatchObject({ physics: 'ready', playPending: false, screen: 'title' });
    resetGame();
    expect(getHud().physics).toBe('ready');
  });

  it('starts the round on the same call when the engine is already ready', () => {
    const epoch = getEpoch();
    void playWhenReady();
    expect(getHud().screen).toBe('playing');
    expect(getEpoch()).toBe(epoch + 1);
  });
});
