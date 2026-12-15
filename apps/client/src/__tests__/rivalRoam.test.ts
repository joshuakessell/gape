import { DEFAULT_RIVAL_CONFIG, applyEaten } from '@gape/shared';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { stepGame } from '../game/gameLoop';
import { allHoles, rivals } from '../game/holes';
import { propPhases, remaining } from '../game/propsRuntime';
import { pauseGame, resumeGame, round, startRound, toTitle } from '../game/session';
import { currentRivalConfig, setRivalConfig } from '../game/rivalTuning';
import { PLAY_BOUNDS, START_RADIUS, holeState } from '../holeState';
import { enabledRingCount, ringSlot } from '../physics/rings';
import { bootPhysics } from './physicsKit';

const DT = 1 / 60;

beforeAll(bootPhysics);
beforeEach(() => setRivalConfig({ ...DEFAULT_RIVAL_CONFIG, count: 3 }));
afterEach(() => {
  if (round.state.status === 'paused') resumeGame();
  round.state = { ...round.state, status: 'ended' };
  toTitle();
  setRivalConfig({ ...DEFAULT_RIVAL_CONFIG, count: 0 });
});

function endRoundNow(): void {
  round.state = { ...round.state, timeLeft: 0 };
  stepGame(DT);
}

describe('rival spawn', () => {
  it('a plain test file starts rival-free (setup file)', () => {
    setRivalConfig({ ...DEFAULT_RIVAL_CONFIG, count: 0 });
    expect(currentRivalConfig().count).toBe(0);
    startRound();
    expect(rivals).toHaveLength(0);
    expect(enabledRingCount()).toBe(1);
  });

  it('places three rivals one per quadrant with their rings at the spawn', () => {
    startRound();
    expect(allHoles()).toHaveLength(4);
    expect(rivals.map((r) => [r.pos.x, r.pos.z])).toEqual([
      [28, 28],
      [-28, 28],
      [-28, -28],
    ]);
    for (const r of rivals) {
      expect(r.growth.radius).toBe(START_RADIUS);
      expect(r.growth.score).toBe(0);
      const t = ringSlot(Number(r.id))!.body.translation();
      expect([t.x, t.z]).toEqual([r.pos.x, r.pos.z]);
    }
    expect(enabledRingCount()).toBe(4);
  });
});

describe('rivals in a round', () => {
  it('roam inside the bounds, eat props and leave the player score out of it', () => {
    startRound();
    const spawns = rivals.map((r) => ({ ...r.pos }));
    const before = remaining();
    const far = rivals.map(() => 0);
    for (let i = 0; i < 1800; i++) {
      stepGame(DT);
      rivals.forEach((r, k) => {
        expect(Math.abs(r.pos.x)).toBeLessThanOrEqual(PLAY_BOUNDS.halfW);
        expect(Math.abs(r.pos.z)).toBeLessThanOrEqual(PLAY_BOUNDS.halfH);
        far[k] = Math.max(far[k]!, Math.hypot(r.pos.x - spawns[k]!.x, r.pos.z - spawns[k]!.z));
      });
    }
    far.forEach((d) => expect(d).toBeGreaterThanOrEqual(5));
    expect(rivals.some((r) => r.growth.score > 0)).toBe(true);
    // A rival's rim can shove a prop over the parked player's opening, so allow a stray point; the
    // points rivals ate (hundreds) never reach the player.
    expect(holeState.growth.score).toBeLessThan(5);
    expect(remaining()).toBeLessThan(before);
    expect([...propPhases.values()]).toContain('gone');
  }, 30_000);

  it('grows a rival through the stage table with its ring following', () => {
    startRound();
    const rival = rivals[0]!;
    rival.growth = applyEaten(rival.growth, 24);
    expect(rival.growth.tier).toBe(1);
    for (let i = 0; i < 60; i++) stepGame(DT);
    expect(rival.growth.radius).toBeCloseTo(2.0, 1);
    const ring = ringSlot(Number(rival.id))!;
    expect(ring.radius).toBeCloseTo(rival.growth.radius, 5);
  });

  it('freezes rivals while paused', () => {
    startRound();
    for (let i = 0; i < 30; i++) stepGame(DT);
    pauseGame('manual');
    const frozen = rivals.map((r) => ({ ...r.pos }));
    for (let i = 0; i < 10; i++) stepGame(DT);
    expect(rivals.map((r) => ({ ...r.pos }))).toEqual(frozen);
  });

  it('puts every rival back at its spawn on Play Again and clears them on the Title', () => {
    startRound();
    const spawns = rivals.map((r) => ({ ...r.pos }));
    for (let i = 0; i < 120; i++) stepGame(DT);
    rivals[0]!.growth = applyEaten(rivals[0]!.growth, 30);
    endRoundNow();
    expect(round.state.status).toBe('ended');
    startRound();
    expect(rivals.map((r) => ({ ...r.pos }))).toEqual(spawns);
    for (const r of rivals) {
      expect(r.growth.score).toBe(0);
      expect(r.growth.radius).toBe(START_RADIUS);
    }
    pauseGame('manual');
    toTitle();
    expect(allHoles()).toHaveLength(1);
    expect(enabledRingCount()).toBe(1);
  });
});
