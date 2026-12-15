import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { stepGame } from '../game/gameLoop';
import { CITY } from '../content/city';
import { POSE_STRIDE, placedProps, poses, propPhases } from '../game/propsRuntime';
import { resetGame, startRound } from '../game/session';
import { getHud } from '../game/store';
import { holeState } from '../holeState';
import { MANIFEST } from '../content/manifest';
import { kickProp } from '../physics/debug';
import { physicsStats, physicsTiming } from '../physics/world';
import { AWAY, bootPhysics, frames, isolated, lowestY, tiltDegrees } from './physicsKit';

const points = (defId: string): number => MANIFEST.props.find((d) => d.id === defId)!.points;

beforeAll(bootPhysics);
beforeEach(resetGame);

describe('rest', () => {
  it('leaves the whole map asleep and in place while the hole is away from every prop', () => {
    frames(120, AWAY);
    expect(physicsStats()).toMatchObject({ awake: 0 });
    expect(physicsStats().maxPoseDrift).toBeLessThanOrEqual(0.01);
  });
});

describe('the placed city', () => {
  it('numbers every prop by its index in CITY.props', () => {
    expect(placedProps).toBe(CITY.props);
    placedProps.forEach((p, i) => expect(p.uid).toBe(i));
  });

  it('isolate clears every neighbour within 6 of the subject, and resetGame brings them all back', () => {
    const lamp = isolated('lamp');
    const o = lamp.uid * POSE_STRIDE;
    const near = placedProps.filter((p) => p.uid !== lamp.uid && Math.hypot(p.pos.x - lamp.pos.x, p.pos.z - lamp.pos.z) <= 6);
    expect(near.length).toBeGreaterThan(0);
    const left = placedProps.filter((p) => {
      const q = p.uid * POSE_STRIDE;
      return p.uid !== lamp.uid && propPhases.get(p.uid) !== 'gone' && Math.hypot(poses[q]! - poses[o]!, poses[q + 2]! - poses[o + 2]!) <= 6;
    });
    expect(left).toHaveLength(0);
    expect(propPhases.get(lamp.uid)).toBe('rest');
    expect(physicsStats().enabled).toBe(placedProps.length - near.length);
    resetGame();
    expect(physicsStats().enabled).toBe(placedProps.length);
    expect(placedProps.every((p) => propPhases.get(p.uid) === 'rest')).toBe(true);
  });
});

describe('timing', () => {
  it('reports the engine init time and a step mean that never exceeds the max', () => {
    frames(60, AWAY);
    const { initMs, stepMeanMs, stepMaxMs } = physicsTiming();
    expect(Number.isFinite(initMs)).toBe(true);
    expect(initMs).toBeGreaterThan(0);
    expect(Number.isFinite(stepMeanMs)).toBe(true);
    expect(stepMeanMs).toBeLessThanOrEqual(stepMaxMs);
    expect(stepMaxMs).toBeGreaterThan(0);
  });
});

describe('tip and settle', () => {
  it('rocks a crate given one edge impulse, then lets it settle back to sleep', () => {
    const crate = isolated('crate');
    const o = crate.uid * POSE_STRIDE;
    const seeded = [poses[o]!, poses[o + 3]!, poses[o + 5]!];
    kickProp(crate.uid, 1);
    let tiltedAt = -1;
    let moved = false;
    for (let i = 0; i < 30; i++) {
      frames(1, AWAY);
      if (tiltedAt < 0 && tiltDegrees(crate.uid) > 3) tiltedAt = i;
      moved ||= poses[o + 3] !== seeded[1] || poses[o + 5] !== seeded[2];
    }
    expect(tiltedAt).toBeGreaterThanOrEqual(0);
    expect(moved).toBe(true);
    let settled = -1;
    for (let i = 0; i < 300 && settled < 0; i++) {
      frames(1, AWAY);
      if (tiltDegrees(crate.uid) < 2 && physicsStats().awake === 0) settled = i;
    }
    expect(settled).toBeGreaterThanOrEqual(0);
    expect(tiltDegrees(crate.uid)).toBeLessThan(2);
    expect(physicsStats().awake).toBe(0);
  });

  it('tips a cone past 60 degrees with four alternating edge impulses', () => {
    const cone = isolated('cone');
    let tilt = 0;
    let lowest = Infinity;
    for (let kick = 0; kick < 4; kick++) {
      kickProp(cone.uid, kick % 2 === 0 ? 1 : -1);
      for (let i = 0; i < 10; i++) {
        frames(1, AWAY);
        tilt = Math.max(tilt, tiltDegrees(cone.uid));
        lowest = Math.min(lowest, lowestY(cone.uid));
      }
    }
    expect(tilt).toBeGreaterThan(60);
    expect(lowest).toBeGreaterThanOrEqual(-0.05);
  });
});

describe('driven tip-in', () => {
  it('tips a lamp in over the rim when the opening edge passes under it, with no injected impulse', () => {
    startRound(); // resets the world, so isolate after it
    const lamp = isolated('lamp');
    const dir = lamp.pos.x >= 0 ? 1 : -1;
    holeState.growth = { ...holeState.growth, tier: 1, radius: 2.0 };
    holeState.pos = { x: lamp.pos.x - dir * 3.5, z: lamp.pos.z };
    holeState.target = { x: lamp.pos.x - dir * 1.9, z: lamp.pos.z };
    const before = getHud().score;
    let tilt = 0;
    let goneAt = -1;
    for (let i = 0; i < 240 && goneAt < 0; i++) {
      stepGame(1 / 60);
      if (propPhases.get(lamp.uid) === 'gone') goneAt = i;
      else tilt = Math.max(tilt, tiltDegrees(lamp.uid));
    }
    expect(holeState.pos.x).toBeCloseTo(lamp.pos.x - dir * 1.9, 3);
    expect(tilt).toBeGreaterThan(10);
    expect(goneAt).toBeGreaterThanOrEqual(0);
    expect(getHud().score).toBeGreaterThanOrEqual(before + points('lamp'));
    expect(placedProps).toHaveLength(CITY.props.length);
  });
});
