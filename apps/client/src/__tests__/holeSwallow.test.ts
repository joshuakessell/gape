import { DEFAULT_RIVAL_CONFIG, DEFAULT_ROUND_CONFIG, swallowGain } from '@gape/shared';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { stepGame } from '../game/gameLoop';
import { holeViews, rivals, rosterVersion } from '../game/holes';
import { NO_OWNER, propOwners, propPhases, transferPitProps } from '../game/propsRuntime';
import { resumeGame, round, startRound, toTitle } from '../game/session';
import { setRivalConfig } from '../game/rivalTuning';
import { getHud } from '../game/store';
import { holeState } from '../holeState';
import { enabledRingCount, ringSlot } from '../physics/rings';
import { bootPhysics, isolated } from './physicsKit';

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

/** The player as a stage-3 hole (radius 2.7) at a spot, with a score. */
function bigPlayer(at: { x: number; z: number }, score = 0): void {
  holeState.pos = { ...at };
  holeState.growth = { radius: 2.7, tier: 2, score };
}

describe('the player swallows a rival', () => {
  it('gains half the score plus ten and retires the rival for the round', () => {
    startRound();
    const rival = rivals[0]!;
    const version = rosterVersion();
    bigPlayer({ x: 0, z: 0 });
    rival.pos = { x: 0, z: 0 };
    rival.growth = { radius: 1.5, tier: 0, score: 40 };
    stepGame(DT);
    expect(rival.alive).toBe(false);
    expect(holeState.growth.score).toBe(30);
    expect(holeViews(DT).map((v) => v.id)).toEqual([0]);
    expect(ringSlot(1)!.body.isEnabled()).toBe(false);
    expect(round.state.status).toBe('running');
    expect(rosterVersion()).toBeGreaterThan(version);
    for (let i = 0; i < 120; i++) stepGame(DT);
    expect(rival.alive).toBe(false);
    expect(holeViews(DT)).toHaveLength(1);
  });

  it('can cross a benchmark and extend the clock', () => {
    startRound();
    bigPlayer({ x: 0, z: 0 });
    rivals[0]!.pos = { x: 0, z: 0 };
    rivals[0]!.growth = { radius: 1.5, tier: 0, score: 40 };
    const before = round.state.timeLeft;
    stepGame(DT);
    expect(round.state.benchmarkIndex).toBe(1);
    expect(round.state.timeLeft).toBeGreaterThan(before + DEFAULT_ROUND_CONFIG.extension - 1);
  });

  it('buzzes 40 ms once however many rivals the player ate that frame', () => {
    setRivalConfig({ ...DEFAULT_RIVAL_CONFIG, count: 2 });
    startRound();
    bigPlayer({ x: 0, z: 0 });
    stepGame(DT); // announces the stage-up (its own buzz) while the rivals are far away
    vibrate.mockClear();
    for (const r of rivals) r.pos = { x: 0, z: 0 };
    stepGame(DT);
    expect(rivals.every((r) => !r.alive)).toBe(true);
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(vibrate).toHaveBeenCalledWith(40);
  });

  it('hands the pit props of the swallowed rival to the player', () => {
    startRound();
    const pebble = isolated('pebble');
    const rival = rivals[0]!;
    rival.pos = { ...pebble.pos };
    for (let i = 0; i < 30 && propOwners[pebble.uid] !== 1; i++) stepGame(DT);
    expect(propOwners[pebble.uid]).toBe(1);
    bigPlayer(pebble.pos);
    const before = holeState.growth.score;
    stepGame(DT);
    expect(rival.alive).toBe(false);
    expect(propOwners[pebble.uid]).toBe(0);
    for (let i = 0; i < 200 && propPhases.get(pebble.uid) !== 'gone'; i++) stepGame(DT);
    expect(propPhases.get(pebble.uid)).toBe('gone');
    expect(holeState.growth.score).toBeGreaterThan(before + swallowGain(0));
  });
});

describe('transferPitProps', () => {
  it('moves only the props owned by the giver and counts them', () => {
    propOwners[3] = 1;
    propOwners[4] = 1;
    propOwners[5] = 2;
    expect(transferPitProps(1, 0)).toBe(2);
    expect([propOwners[3], propOwners[4], propOwners[5]]).toEqual([0, 0, 2]);
    propOwners.fill(NO_OWNER);
  });
});

describe('rivals swallow each other', () => {
  const spot = () => isolated('pebble').pos;

  beforeEach(() => setRivalConfig({ ...DEFAULT_RIVAL_CONFIG, count: 2 }));

  it('lets the larger eat the smaller, silently', () => {
    startRound();
    const at = spot();
    const [big, small] = [rivals[0]!, rivals[1]!];
    big.pos = { ...at };
    big.growth = { radius: 2.7, tier: 2, score: 50 };
    small.pos = { ...at };
    small.growth = { radius: 1.5, tier: 0, score: 20 };
    stepGame(DT);
    expect(small.alive).toBe(false);
    expect(big.alive).toBe(true);
    expect(big.growth.score).toBe(50 + swallowGain(20));
    expect(holeState.alive).toBe(true);
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('never lets equal holes eat each other', () => {
    startRound();
    const at = spot();
    for (const r of rivals) {
      r.pos = { ...at };
      r.growth = { radius: 2.0, tier: 1, score: 30 };
    }
    stepGame(DT);
    expect(rivals.every((r) => r.alive && r.growth.score === 30)).toBe(true);
  });
});
