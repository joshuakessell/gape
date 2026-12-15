import { applyEaten, initialGrowth } from '@gape/shared';
import { describe, expect, it } from 'vitest';
import { stepGame } from '../game/gameLoop';
import { markGone, placedProps, propPhases } from '../game/propsRuntime';
import { getEpoch, publishHud, resetGame, round, startRound, toTitle } from '../game/session';
import { getHud } from '../game/store';
import { START_RADIUS, holeState } from '../holeState';

const DT = 1 / 32;
const CAP = 4000;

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

function dirtyRoundToResults(): void {
  holeState.pos = { x: 5, z: -3 };
  holeState.pressed.add('KeyD');
  for (let i = 0; i < 8; i++) holeState.growth = applyEaten(holeState.growth, 1);
  for (const uid of [0, 1, 2]) markGone(uid);
  holeState.pressed.clear();
  stepUntilResults();
}

function snapshot() {
  return structuredClone({
    pos: holeState.pos,
    growth: holeState.growth,
    phases: phases(),
    round: round.state,
    hud: getHud(),
  });
}

describe('full reset', () => {
  it('Play Again brings back a small centred hole, every prop and a fresh clock', () => {
    resetGame();
    publishHud();
    startRound();
    expect(holeState.growth.tier).toBe(0);
    dirtyRoundToResults();
    expect(holeState.growth.tier).toBe(1);

    startRound();
    expect(holeState.pos).toEqual({ x: 0, z: 0 });
    expect(holeState.growth).toEqual(initialGrowth(START_RADIUS));
    expect(holeState.pressed.size).toBe(0);
    expect(holeState.target).toBeNull();
    for (const phase of phases()) expect(phase).toBe('rest');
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
    for (let cycle = 0; cycle < 3; cycle++) {
      dirtyRoundToResults();
      startRound();
      expect(snapshot()).toEqual(start);
    }
    expect(propPhases).toBe(map);
    expect(placedProps).toBe(props);
    expect(holeState.pressed).toBe(pressed);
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
  });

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
