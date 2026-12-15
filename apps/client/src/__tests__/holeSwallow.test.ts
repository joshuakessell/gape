import { DEFAULT_RIVAL_CONFIG, swallowGain } from '@gape/shared';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { stepGame } from '../game/gameLoop';
import { rivals } from '../game/holes';
import { resumeGame, round, startRound, toTitle } from '../game/session';
import { setRivalConfig } from '../game/rivalTuning';
import { getHud } from '../game/store';
import { holeState } from '../holeState';
import { enabledRingCount, ringSlot } from '../physics/rings';
import { bootPhysics } from './physicsKit';

const DT = 1 / 60;
const vibrate = vi.fn();

beforeAll(bootPhysics);
beforeEach(() => {
  setRivalConfig({ ...DEFAULT_RIVAL_CONFIG, count: 1 });
  vibrate.mockClear();
  vi.stubGlobal('navigator', { vibrate });
});
afterEach(() => {
  vi.unstubAllGlobals();
  if (round.state.status === 'paused') resumeGame();
  round.state = { ...round.state, status: 'ended' };
  toTitle();
  setRivalConfig({ ...DEFAULT_RIVAL_CONFIG, count: 0 });
});

/** Start a one-rival round and put a stage-3 rival (radius 2.7) on the player's start spot. */
function rivalOnPlayer(score = 100) {
  startRound();
  const rival = rivals[0]!;
  rival.pos = { x: 0, z: 0 };
  rival.growth = { radius: 2.7, tier: 2, score };
  return rival;
}

describe('the player swallowed by a rival', () => {
  it('ends the round on that frame with the swallower named', () => {
    const rival = rivalOnPlayer();
    stepGame(DT);
    expect(round.state.endReason).toBe('swallowed');
    expect(getHud().screen).toBe('results');
    expect(getHud().swallowedBy).toBe(rival.name);
    expect(holeState.alive).toBe(false);
    expect(rival.alive).toBe(true);
    expect(rival.growth.score).toBe(100 + swallowGain(0));
    expect(enabledRingCount()).toBe(1);
    expect(ringSlot(Number(rival.id))).toBeDefined();
  });

  it('buzzes 80 ms once', () => {
    rivalOnPlayer();
    stepGame(DT);
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(vibrate).toHaveBeenCalledWith(80);
  });

  it('brings the player back alive on Play Again, with the name cleared', () => {
    rivalOnPlayer();
    stepGame(DT);
    startRound();
    expect(holeState.alive).toBe(true);
    expect(getHud().swallowedBy).toBeNull();
    expect(getHud().screen).toBe('playing');
    expect(enabledRingCount()).toBe(2);
    expect(ringSlot(0)!.body.isEnabled()).toBe(true);
  });

  it('does nothing when the rival is the same size', () => {
    startRound();
    rivals[0]!.pos = { x: 0, z: 0 };
    stepGame(DT);
    expect(round.state.status).toBe('running');
    expect(holeState.alive).toBe(true);
  });
});
