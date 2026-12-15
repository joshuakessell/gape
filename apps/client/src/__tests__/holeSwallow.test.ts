import { DEFAULT_RIVAL_CONFIG, DEFAULT_ROUND_CONFIG, OPENING_GRACE, applyEaten, initialGrowth, swallowGain } from '@gape/shared';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { stepGame } from '../game/gameLoop';
import { holeViews, rivals, rosterVersion } from '../game/holes';
import { NO_OWNER, propOwners, propPhases, transferPitProps } from '../game/propsRuntime';
import { publishHud, resumeGame, round, startRound, toTitle } from '../game/session';
import { setRivalConfig } from '../game/rivalTuning';
import { getHud } from '../game/store';
import { holeState } from '../holeState';
import { enabledRingCount, ringSlot } from '../physics/rings';
import { noteOnScreen, resetChipState } from '../ui/chipRegistry';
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
  resetChipState();
  vi.unstubAllGlobals();
  if (round.state.status === 'paused') resumeGame();
  round.state = { ...round.state, status: 'ended' };
  toTitle();
  setRivalConfig({ ...DEFAULT_RIVAL_CONFIG, count: 0 });
});

/** Start a one-rival round past the opening grace and put a stage-3 rival (radius 2.7) on the player's start spot. */
function rivalOnPlayer(score = 100) {
  startRound();
  round.state = { ...round.state, elapsed: OPENING_GRACE };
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
    expect(ringSlot(Number(rival.id))!.body.isEnabled()).toBe(true);
    expect(ringSlot(0)!.body.isEnabled()).toBe(false);
  });

  it('cannot swallow the player during the opening grace, then does', () => {
    const rival = rivalOnPlayer();
    round.state = { ...round.state, elapsed: OPENING_GRACE - 1 };
    stepGame(DT);
    expect(round.state.status).toBe('running');
    expect(holeState.alive).toBe(true);
    expect(rival.growth.score).toBe(100);
    expect(vibrate).not.toHaveBeenCalled();
    round.state = { ...round.state, elapsed: OPENING_GRACE };
    stepGame(DT);
    expect(round.state.endReason).toBe('swallowed');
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

/** A player at stage 3 whose stage-up is already announced, so later cues come from the frame under test. */
function announcedBigPlayer(): void {
  bigPlayer({ x: 0, z: 0 });
  stepGame(DT);
  vibrate.mockClear();
}

function rivalAt(index: number, score: number): void {
  rivals[index]!.pos = { x: 0, z: 0 };
  rivals[index]!.growth = { radius: 1.5, tier: 0, score };
}

describe('swallow events', () => {
  it('makes one "you" event naming the rival the player ate', () => {
    startRound();
    announcedBigPlayer();
    rivalAt(0, 0);
    stepGame(DT);
    const { eventSeq, holeEvent } = getHud();
    expect(eventSeq).toBe(1);
    expect(holeEvent).toEqual({ kind: 'you', victims: [{ name: rivals[0]!.name, color: rivals[0]!.color }] });
  });

  it('lists every rival the player ate on one frame in a single event', () => {
    setRivalConfig({ ...DEFAULT_RIVAL_CONFIG, count: 2 });
    startRound();
    announcedBigPlayer();
    rivalAt(0, 0);
    rivalAt(1, 0);
    stepGame(DT);
    expect(getHud().eventSeq).toBe(1);
    const event = getHud().holeEvent;
    expect(event?.kind === 'you' && event.victims.map((v) => v.name)).toEqual(rivals.map((r) => r.name));
  });

  it('makes a "rival" event for rival versus rival and none when only the player was eaten', () => {
    setRivalConfig({ ...DEFAULT_RIVAL_CONFIG, count: 2 });
    startRound();
    const at = isolated('pebble').pos;
    rivals[0]!.pos = { ...at };
    rivals[0]!.growth = { radius: 2.7, tier: 2, score: 50 };
    rivals[1]!.pos = { ...at };
    noteOnScreen(rivals[1]!.id, true);
    stepGame(DT);
    const [big, small] = [rivals[0]!, rivals[1]!];
    expect(getHud().holeEvent).toEqual({
      kind: 'rival',
      eater: { name: big.name, color: big.color },
      victim: { name: small.name, color: small.color },
    });
    expect(getHud().eventSeq).toBe(1);
  });

  it('makes no event on a frame where only the player was eaten', () => {
    rivalOnPlayer();
    stepGame(DT);
    expect(getHud().eventSeq).toBe(0);
    expect(getHud().holeEvent).toBeNull();
  });

  it('keeps the same event object across publishes', () => {
    startRound();
    announcedBigPlayer();
    rivalAt(0, 0);
    stepGame(DT);
    const [snap, event] = [getHud(), getHud().holeEvent];
    publishHud();
    stepGame(DT);
    expect(getHud().holeEvent).toBe(event);
    expect(getHud().eventSeq).toBe(1);
    expect(snap.holeEvent).toBe(event);
  });
});

describe('cue priority', () => {
  it('says swallow after a swallow frame, and over a goal reached the same frame', () => {
    startRound();
    announcedBigPlayer();
    rivalAt(0, 0);
    stepGame(DT);
    expect(getHud().lastCue).toBe('hole');
  });

  it('keeps swallow over a benchmark crossed by the gain', () => {
    startRound();
    announcedBigPlayer();
    rivalAt(0, 40);
    stepGame(DT);
    expect(round.state.benchmarkIndex).toBe(1);
    expect(getHud().lastCue).toBe('hole');
  });

  it('lets a stage-up on the same frame win', () => {
    startRound();
    rivalAt(0, 40);
    rivals[0]!.growth = { ...rivals[0]!.growth, radius: 1.0 }; // smaller than the stage-1 player
    stepGame(DT);
    expect(holeState.growth.tier).toBe(1);
    expect(getHud().lastCue).toBe('stage');
  });
});

describe('final place', () => {
  function endByTimeout(): void {
    // A high benchmark index, so the scores set below do not extend the clock on the way out.
    round.state = { ...round.state, timeLeft: 0, benchmarkIndex: 5 };
    stepGame(DT);
  }

  it('ranks the player among every hole when the clock runs out, ties sharing the better place', () => {
    setRivalConfig({ ...DEFAULT_RIVAL_CONFIG, count: 3 });
    startRound();
    [55, 40, 12].forEach((score, k) => {
      rivals[k]!.growth = applyEaten(initialGrowth(1.5), score);
    });
    holeState.growth = applyEaten(initialGrowth(1.5), 40);
    expect(getHud().place).toBeNull();
    endByTimeout();
    expect(round.state.endReason).toBe('timeout');
    expect(getHud().place).toEqual({ rank: 2, total: 4 });
    expect(getHud().rivalCount).toBe(3);
  });

  it('also places a round ended by being swallowed', () => {
    rivalOnPlayer();
    stepGame(DT);
    expect(getHud().place).toEqual({ rank: 2, total: 2 });
  });

  it('counts a swallowed rival at its frozen score', () => {
    startRound();
    announcedBigPlayer();
    rivalAt(0, 40);
    stepGame(DT);
    holeState.growth = { ...holeState.growth, score: 35 };
    endByTimeout();
    expect(rivals[0]!.growth.score).toBe(40);
    expect(getHud().place).toEqual({ rank: 2, total: 2 });
  });

  it('computes nothing when there were no rivals', () => {
    setRivalConfig({ ...DEFAULT_RIVAL_CONFIG, count: 0 });
    startRound();
    endByTimeout();
    expect(getHud().place).toBeNull();
    expect(getHud().rivalCount).toBe(0);
  });

  it('is cleared with the rest on Play Again and on the Title', () => {
    rivalOnPlayer();
    stepGame(DT);
    expect(getHud().place).not.toBeNull();
    startRound();
    const clear = { eventSeq: 0, holeEvent: null, place: null, swallowedBy: null };
    expect(getHud()).toMatchObject({ ...clear, rivalCount: 1 });
    rivals[0]!.pos = { x: 0, z: 0 };
    rivals[0]!.growth = { radius: 2.7, tier: 2, score: 5 };
    round.state = { ...round.state, elapsed: OPENING_GRACE };
    stepGame(DT);
    toTitle();
    expect(getHud()).toMatchObject({ ...clear, rivalCount: 0 });
  });
});

describe('which swallow events are announced', () => {
  /** Two rivals on one spot, the first big enough to eat the second. */
  function rivalMeetsRival(): void {
    setRivalConfig({ ...DEFAULT_RIVAL_CONFIG, count: 2 });
    startRound();
    const at = isolated('pebble').pos;
    rivals[0]!.pos = { ...at };
    rivals[0]!.growth = { radius: 2.7, tier: 2, score: 50 };
    rivals[1]!.pos = { ...at };
  }

  it('keeps the swallow but makes no event, seq step or cue when the victim was off screen', () => {
    rivalMeetsRival();
    noteOnScreen(rivals[1]!.id, false);
    stepGame(DT);
    expect(rivals[1]!.alive).toBe(false);
    expect(rivals[0]!.growth.score).toBe(50 + swallowGain(0));
    expect(getHud().eventSeq).toBe(0);
    expect(getHud().holeEvent).toBeNull();
    expect(getHud().lastCue).not.toBe('hole');
  });

  it('announces it when the victim was on screen', () => {
    rivalMeetsRival();
    noteOnScreen(rivals[1]!.id, true);
    stepGame(DT);
    expect(getHud().eventSeq).toBe(1);
    expect(getHud().holeEvent?.kind).toBe('rival');
    expect(getHud().lastCue).toBe('hole');
  });

  /** A player eats rival 0 now; rival 1 is eaten by rival 2 after the given seconds of round time. */
  function youThenRival(gap: number): void {
    setRivalConfig({ ...DEFAULT_RIVAL_CONFIG, count: 3 });
    startRound();
    announcedBigPlayer();
    rivalAt(0, 0);
    stepGame(DT);
    const at = isolated('pebble').pos;
    rivals[1]!.pos = { ...at };
    rivals[2]!.pos = { ...at };
    rivals[2]!.growth = { radius: 2.7, tier: 2, score: 50 };
    noteOnScreen(rivals[1]!.id, true);
    round.state = { ...round.state, elapsed: round.state.elapsed + gap };
    stepGame(DT);
  }

  it('drops rival news 1 s after a "you" toast and keeps the "you" event', () => {
    youThenRival(1);
    expect(rivals[1]!.alive).toBe(false);
    expect(getHud().eventSeq).toBe(1);
    expect(getHud().holeEvent?.kind).toBe('you');
  });

  it('keeps rival news 2.5 s after a "you" toast', () => {
    youThenRival(2.5);
    expect(getHud().eventSeq).toBe(2);
    expect(getHud().holeEvent?.kind).toBe('rival');
  });

  it('always toasts a "you" event, on screen or not', () => {
    startRound();
    announcedBigPlayer();
    rivalAt(0, 0);
    noteOnScreen(rivals[0]!.id, false);
    stepGame(DT);
    expect(getHud().holeEvent?.kind).toBe('you');
  });
});
