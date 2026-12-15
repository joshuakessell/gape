import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { stepGame } from '../game/gameLoop';
import { propPhases } from '../game/propsRuntime';
import { resetGame, round, startRound } from '../game/session';
import { holeState } from '../holeState';
import { kickProp } from '../physics/debug';
import { physicsStats } from '../physics/world';
import { bootPhysics, byIsolation, frames, lowestY, tiltDegrees } from './physicsKit';

beforeAll(bootPhysics);
beforeEach(resetGame);

describe('class gating', () => {
  it('keeps a crate on the ground under a Pothole, then drops it into a Sinkhole', () => {
    const crate = byIsolation('crate')[0]!;
    const at = { x: crate.pos.x, z: crate.pos.z };
    const small = { ...at, radius: 1.5, tier: 0 };
    let total = 0;
    for (let i = 0; i < 180; i++) {
      total += frames(1, small);
      expect(propPhases.get(crate.uid)).toBe('rest');
    }
    expect(total).toBe(0);

    const grown = { ...at, radius: 2.7, tier: 2 };
    for (let i = 0; i < 240 && propPhases.get(crate.uid) !== 'gone'; i++) total += frames(1, grown);
    expect(propPhases.get(crate.uid)).toBe('gone');
    expect(total).toBe(12);
  });
});

describe('wobble', () => {
  it('rocks a too-big crate under the hole without a cost to score, time or stage', () => {
    const crate = byIsolation('crate')[0]!;
    startRound();
    holeState.pos = { ...crate.pos };
    let tilt = 0;
    let lowest = Infinity;
    let phaseHeld = true;
    for (let i = 0; i < 120; i++) {
      stepGame(1 / 60);
      tilt = Math.max(tilt, tiltDegrees(crate.uid));
      lowest = Math.min(lowest, lowestY(crate.uid));
      phaseHeld &&= propPhases.get(crate.uid) === 'rest';
    }
    expect(tilt).toBeGreaterThan(1);
    expect(phaseHeld).toBe(true);
    // The rocking edge may press into the ground by a few hundredths per kick (-0.02 to -0.06 across crates);
    // sinking further would mean it is falling through, so the bound is 0.1.
    expect(lowest).toBeGreaterThanOrEqual(-0.1);
    expect(holeState.growth).toMatchObject({ score: 0, tier: 0 });
    expect(Math.abs(round.state.timeLeft - (60 - 120 / 60))).toBeLessThan(1e-9);
  });

  it('wakes and tips a resting crate when kicked', () => {
    const crate = byIsolation('crate')[1]!;
    expect(physicsStats().awake).toBe(0);
    kickProp(crate.uid, 1);
    expect(physicsStats().awake).toBe(1);
    const away = { x: crate.pos.x + 20, z: crate.pos.z, radius: 1.5, tier: 0 };
    let tilt = 0;
    for (let i = 0; i < 30; i++) {
      frames(1, away);
      tilt = Math.max(tilt, tiltDegrees(crate.uid));
    }
    expect(tilt).toBeGreaterThan(0.5);
  });
});
