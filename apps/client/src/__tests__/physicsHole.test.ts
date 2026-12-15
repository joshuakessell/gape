import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { stepGame } from '../game/gameLoop';
import { CITY } from '../content/city';
import { placedProps, propPhases } from '../game/propsRuntime';
import { resetGame, startRound } from '../game/session';
import { getHud } from '../game/store';
import { holeState } from '../holeState';
import { MANIFEST } from '../content/manifest';
import { POSE_STRIDE, poses } from '../game/propsRuntime';
import { debugTeleport } from '../physics/debug';
import { physicsStats } from '../physics/world';
import { disableHoleRing, enabledRingCount, ringSlot, setHoleRings } from '../physics/rings';
import { AWAY, bootPhysics, frames, framesMulti, isolated, poseY, velY } from './physicsKit';

const points = (defId: string): number => MANIFEST.props.find((d) => d.id === defId)!.points;

beforeAll(bootPhysics);
beforeEach(resetGame); // every case starts from a clean world

describe('physics hole', () => {
  it('boots with every body enabled and asleep', () => {
    expect(physicsStats()).toMatchObject({ ready: true, bodies: placedProps.length, enabled: placedProps.length, awake: 0 });
  });

  it('pebble over the opening falls in and scores exactly once', () => {
    const pebble = isolated('pebble');
    const view = { x: pebble.pos.x, z: pebble.pos.z, radius: 1.5, tier: 4 };
    let total = 0;
    let sawPit = false;
    for (let i = 0; i < 180 && propPhases.get(pebble.uid) !== 'gone'; i++) {
      total += frames(1, view);
      sawPit ||= propPhases.get(pebble.uid) === 'pit';
    }
    expect(sawPit).toBe(true);
    expect(propPhases.get(pebble.uid)).toBe('gone');
    expect(total).toBe(points('pebble'));
    expect(frames(30, view)).toBe(0);
  });

  it('stepGame raises the HUD score by the pebble points', () => {
    resetGame();
    startRound();
    const pebble = isolated('pebble', 1);
    holeState.pos = { ...pebble.pos };
    holeState.growth = { ...holeState.growth, radius: 1.5, tier: 4 };
    const before = holeState.growth.score;
    for (let i = 0; i < 180 && propPhases.get(pebble.uid) !== 'gone'; i++) stepGame(1 / 60);
    expect(propPhases.get(pebble.uid)).toBe('gone');
    expect(holeState.growth.score).toBe(before + points('pebble'));
    expect(getHud().score).toBe(before + points('pebble'));
    expect(placedProps).toHaveLength(CITY.props.length);
    resetGame();
  });

  it('a crate wider than the opening sits on the rim, then drops in once the hole grows', () => {
    const crate = isolated('crate');
    const view = { x: crate.pos.x, z: crate.pos.z, radius: 0.9, tier: 4 };
    let lowest = Infinity;
    for (let i = 0; i < 120; i++) {
      frames(1, view);
      lowest = Math.min(lowest, poseY(crate.uid));
    }
    expect(lowest).toBeGreaterThan(0.8);
    expect(propPhases.get(crate.uid)).not.toBe('gone');
    expect(physicsStats().ringRadius).toBeCloseTo(0.9, 4);
    expect(physicsStats().ringX).toBeCloseTo(crate.pos.x, 4);
    expect(physicsStats().ringZ).toBeCloseTo(crate.pos.z, 4);

    const grown = { ...view, radius: 2.7 };
    let total = frames(1, grown);
    expect(physicsStats().ringRadius).toBeCloseTo(2.7, 4);
    for (let i = 0; i < 240 && propPhases.get(crate.uid) !== 'gone'; i++) total += frames(1, grown);
    expect(propPhases.get(crate.uid)).toBe('gone');
    expect(total).toBe(points('crate'));
    expect(frames(30, grown)).toBe(0);
  });

  it('a crate resting on the rim is not thrown up when the hole slides away at 12 u/s', () => {
    const crate = isolated('crate');
    const view = { x: crate.pos.x, z: crate.pos.z, radius: 0.9, tier: 4 };
    frames(60, view);
    let maxUp = -Infinity;
    for (let i = 1; i <= 60; i++) {
      frames(1, { ...view, x: view.x + 0.2 * i });
      maxUp = Math.max(maxUp, velY(crate.uid));
    }
    expect(maxUp).toBeLessThan(4);
    expect(propPhases.get(crate.uid)).toBe('rest');
    expect(Math.abs(poseY(crate.uid) - 0.9)).toBeLessThan(0.1);
  });

  it('a pebble dropping into the opening rides with the hole and still scores', () => {
    const pebble = isolated('pebble');
    const view = { x: pebble.pos.x, z: pebble.pos.z, radius: 1.5, tier: 4 };
    frames(6, view);
    let widest = 0;
    let total = 0;
    for (let i = 1; i <= 120 && propPhases.get(pebble.uid) !== 'gone'; i++) {
      const at = { ...view, x: view.x + 0.2 * i };
      total += frames(1, at);
      if (propPhases.get(pebble.uid) !== 'pit') continue;
      const o = pebble.uid * POSE_STRIDE;
      widest = Math.max(widest, Math.hypot(poses[o]! - at.x, poses[o + 2]! - at.z));
    }
    expect(widest).toBeLessThan(1.5);
    expect(propPhases.get(pebble.uid)).toBe('gone');
    expect(total).toBe(points('pebble'));
  });

  it('a pit prop lost below the world ends on the next frame and scores once', () => {
    const pebble = isolated('pebble');
    const view = { x: pebble.pos.x, z: pebble.pos.z, radius: 1.5, tier: 4 };
    for (let i = 0; i < 30 && propPhases.get(pebble.uid) !== 'pit'; i++) frames(1, view);
    expect(propPhases.get(pebble.uid)).toBe('pit');
    debugTeleport(pebble.uid, -25);
    expect(frames(1, view)).toBe(points('pebble'));
    expect(propPhases.get(pebble.uid)).toBe('gone');
    expect(frames(30, view)).toBe(0);
  });

  it('a resting prop lost below the world is hidden without points', () => {
    const cone = isolated('cone');
    debugTeleport(cone.uid, -25);
    expect(frames(1, AWAY)).toBe(0);
    expect(propPhases.get(cone.uid)).toBe('gone');
  });
});

describe('ring pool', () => {
  const starts = [
    { id: 0, x: 0, z: 0, radius: 1.5 },
    { id: 1, x: 28, z: 28, radius: 1.5 },
    { id: 2, x: -28, z: 28, radius: 2.0 },
  ];

  it('places and sizes a ring for every hole it is given', () => {
    setHoleRings(starts);
    expect(enabledRingCount()).toBe(3);
    expect(ringSlot(1)!.body.translation()).toMatchObject({ x: 28, y: 0, z: 28 });
    expect(ringSlot(2)!.radius).toBeCloseTo(2.0, 6);
  });

  it('switches off one ring and leaves the others', () => {
    setHoleRings(starts);
    disableHoleRing(1);
    expect(enabledRingCount()).toBe(2);
    expect(ringSlot(1)!.body.isEnabled()).toBe(false);
    expect(ringSlot(0)!.body.isEnabled()).toBe(true);
    disableHoleRing(7); // no ring was ever made for this id
    expect(enabledRingCount()).toBe(2);
  });

  it('never holds a pit prop with a disabled ring: it falls and is retired without crediting another hole', () => {
    const pebble = isolated('pebble');
    const second = { id: 1, x: pebble.pos.x, z: pebble.pos.z, radius: 1.5, tier: 0 };
    for (let i = 0; i < 30 && propPhases.get(pebble.uid) !== 'pit'; i++) framesMulti(1, [{ ...AWAY, id: 0 }, second]);
    expect(propPhases.get(pebble.uid)).toBe('pit');
    disableHoleRing(1);
    let credited = 0;
    for (let i = 0; i < 900 && propPhases.get(pebble.uid) !== 'gone'; i++) credited += framesMulti(1, [{ ...AWAY, id: 0 }])[0]!;
    expect(propPhases.get(pebble.uid)).toBe('gone');
    expect(credited).toBe(0);
  });

  it('is back to the player ring alone after a reset and reuses the same bodies next round', () => {
    setHoleRings(starts);
    const handles = [0, 1, 2].map((id) => ringSlot(id)!.body.handle);
    resetGame();
    expect(enabledRingCount()).toBe(1);
    expect(physicsStats().rings).toBe(1);
    setHoleRings(starts);
    expect([0, 1, 2].map((id) => ringSlot(id)!.body.handle)).toEqual(handles);
    resetGame();
    expect(enabledRingCount()).toBe(1);
  });
});
