import { applyEaten, initialGrowth } from '@gape/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { stepGame } from '../game/gameLoop';
import { placedProps, poses, propPhases, remaining } from '../game/propsRuntime';
import { getEpoch, publishHud, resetGame, round, startRound, toTitle } from '../game/session';
import { getHud } from '../game/store';
import { START_RADIUS, holeState } from '../holeState';
import { isolate } from '../physics/debug';
import { lastResetCount } from '../physics/propReset';
import { ringSlot, setHoleRings } from '../physics/rings';
import { physicsStats } from '../physics/world';
import { bootPhysics, byIsolation, isolated } from './physicsKit';

const DT = 1 / 32;
const CAP = 4000;

beforeAll(bootPhysics);

function stepUntilResults(): void {
  let i = 0;
  while (getHud().screen !== 'results' && i < CAP) {
    stepGame(DT);
    i += 1;
  }
  if (i >= CAP) throw new Error('round never ended');
}

function phases() {
  return [...propPhases.values()];
}

// Eat the most isolated pebble through the real loop, grow, then run the clock out.
function dirtyRoundToResults(): void {
  const pebble = isolated('pebble');
  holeState.pos = { ...pebble.pos };
  holeState.growth = { ...holeState.growth, radius: 1.5, tier: 4 };
  const before = holeState.growth.score;
  for (let i = 0; i < 200 && propPhases.get(pebble.uid) !== 'gone'; i++) stepGame(DT);
  if (holeState.growth.score <= before) throw new Error('the pebble was never eaten');
  for (let i = 0; i < 8; i++) holeState.growth = applyEaten(holeState.growth, 3);
  round.state = { ...round.state, timeLeft: 1 };
  stepUntilResults();
}

// snapshot() drops maxPoseDrift (float noise) and compares the seeded pose buffer, which
// asleep bodies never write back to, so check the engine bodies directly: all asleep, all at their seeds.
function expectBodiesReset(): void {
  const stats = physicsStats();
  expect(stats.maxPoseDrift).toBeLessThanOrEqual(0.01);
  expect(stats.awake).toBe(0);
  expect(stats.enabled).toBe(placedProps.length);
}

function snapshot() {
  const stats: Partial<ReturnType<typeof physicsStats>> = physicsStats();
  delete stats.maxPoseDrift; // drift is float noise, not state
  return structuredClone({
    pos: holeState.pos,
    growth: holeState.growth,
    phases: phases(),
    poses: Array.from(poses),
    round: round.state,
    hud: getHud(),
    stats,
  });
}

describe('full reset', () => {
  it('Play Again brings back a small centred hole, every prop and a fresh clock', () => {
    resetGame();
    publishHud();
    startRound();
    expect(holeState.growth.tier).toBe(0);
    dirtyRoundToResults();
    expect(holeState.growth.score).toBeGreaterThan(0);

    startRound();
    expect(holeState.pos).toEqual({ x: 0, z: 0 });
    expect(holeState.growth).toEqual(initialGrowth(START_RADIUS));
    expect(holeState.pressed.size).toBe(0);
    expect(holeState.target).toBeNull();
    for (const phase of phases()) expect(phase).toBe('rest');
    expectBodiesReset();
    expect(getHud()).toMatchObject({ score: 0, tier: 0, secondsLeft: 60, screen: 'playing' });
  });

  it('three Play Again cycles are identical and keep the same objects', () => {
    resetGame();
    publishHud();
    startRound();
    const start = snapshot();
    const map = propPhases;
    const props = placedProps;
    const pressed = holeState.pressed;
    const poseBuffer = poses;
    for (let cycle = 0; cycle < 3; cycle++) {
      dirtyRoundToResults();
      startRound();
      expectBodiesReset();
      expect(snapshot()).toEqual(start);
    }
    expect(propPhases).toBe(map);
    expect(placedProps).toBe(props);
    expect(poses).toBe(poseBuffer);
    expect(holeState.pressed).toBe(pressed);
    expect(start.stats).toMatchObject({ ready: true, bodies: placedProps.length, enabled: placedProps.length, awake: 0, ringRadius: START_RADIUS, rings: 1 });
    expect(start.stats.ringX).toBeCloseTo(0, 6);
    expect(start.stats.ringZ).toBeCloseTo(0, 6);
  });

  it('Play Again leaves only the player ring on, with the same ring bodies every round', () => {
    const rivals = [1, 2, 3].map((id) => ({ id, x: id * 10, z: 30, radius: 1.5 }));
    resetGame();
    setHoleRings([{ id: 0, x: 0, z: 0, radius: START_RADIUS }, ...rivals]);
    const handles = [0, 1, 2, 3].map((id) => ringSlot(id)!.body.handle);
    expect(physicsStats().rings).toBe(4);
    startRound();
    expect(physicsStats().rings).toBe(1);
    setHoleRings([{ id: 0, x: 0, z: 0, radius: START_RADIUS }, ...rivals]);
    expect([0, 1, 2, 3].map((id) => ringSlot(id)!.body.handle)).toEqual(handles);
    resetGame();
    expect(physicsStats().rings).toBe(1);
    expectBodiesReset();
  });

  it('resets only the bodies a round touched, and nothing on an immediate second reset', () => {
    resetGame();
    publishHud();
    startRound();
    dirtyRoundToResults();
    startRound();
    expect(lastResetCount()).toBeGreaterThan(0);
    expect(lastResetCount()).toBeLessThan(100);
    expectBodiesReset();
    resetGame();
    expect(lastResetCount()).toBe(0);
    expectBodiesReset();
  });

  it('brings back every prop the isolate hook cleared', () => {
    resetGame();
    const cleared = isolate(byIsolation('pebble')[0]!.uid, 12);
    expect(cleared).toBeGreaterThan(0);
    expect(physicsStats().enabled).toBe(placedProps.length - cleared);
    resetGame();
    expect(lastResetCount()).toBeGreaterThanOrEqual(cleared);
    expectBodiesReset();
  });

  it('every prop is at rest and counted right after resetGame', () => {
    resetGame();
    expect(remaining()).toBe(placedProps.length);
    for (const phase of phases()) expect(phase).toBe('rest');
    expect(physicsStats()).toMatchObject({ enabled: placedProps.length, awake: 0 });
  });

  it('double taps on Play Again and Back to Title reset once', () => {
    resetGame();
    publishHud();
    startRound();
    stepUntilResults();
    let epoch = getEpoch();
    startRound();
    startRound();
    expect(getEpoch()).toBe(epoch + 1);

    stepUntilResults();
    epoch = getEpoch();
    toTitle();
    toTitle();
    expect(getEpoch()).toBe(epoch + 1);
  }, 20_000); // two full 60 s rounds of stepping: 3.6 s alone, over the 5 s default when the suites share the CPU

  it('held keys move the hole only while a round is running', () => {
    resetGame();
    publishHud();
    holeState.pressed.add('KeyD');
    stepGame(DT);
    expect(holeState.pos).toEqual({ x: 0, z: 0 });

    startRound();
    holeState.pressed.add('KeyD');
    stepGame(DT);
    expect(holeState.pos.x).toBe(0.375);
    expect(holeState.pos.z).toBe(0);

    holeState.pressed.clear();
    stepUntilResults();
    const at = { ...holeState.pos };
    holeState.pressed.add('KeyD');
    stepGame(DT);
    expect(holeState.pos).toEqual(at);
    holeState.pressed.clear();
  });
});
