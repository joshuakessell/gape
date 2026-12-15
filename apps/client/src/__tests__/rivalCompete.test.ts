// AI-02: several holes share one physics world. Each eats through its own ring, a prop goes to exactly
// one hole, and the points land on that hole's id.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MANIFEST } from '../content/manifest';
import { NO_OWNER, POSE_STRIDE, placedProps, poses, propOwners, propPhases } from '../game/propsRuntime';
import { resetGame } from '../game/session';
import { debugTeleport } from '../physics/debug';
import { holeVelocities, resetPitControl } from '../physics/pitControl';
import { propBodiesOrNull } from '../physics/world';
import { AWAY, bootPhysics, frames, framesMulti, isolated } from './physicsKit';

const pebblePoints = MANIFEST.props.find((d) => d.id === 'pebble')!.points;

beforeAll(bootPhysics);
beforeEach(resetGame);

const hole = (id: number, x: number, z: number) => ({ id, x, z, radius: 1.5, tier: 0 });

// The pebble's centre as the engine holds it (single precision), so equal offsets from it are exactly equal distances.
function centreOf(uid: number): { x: number; z: number } {
  const t = propBodiesOrNull()!.bodies[uid]!.translation();
  return { x: t.x, z: t.z };
}

describe('two holes, one pebble', () => {
  it('a second hole over the pebble eats it and only it scores', () => {
    const pebble = isolated('pebble');
    const totals = framesMulti(300, [{ ...AWAY, id: 0 }, hole(1, pebble.pos.x, pebble.pos.z)]);
    expect(propPhases.get(pebble.uid)).toBe('gone');
    expect(totals[0]).toBe(0);
    expect(totals[1]).toBe(pebblePoints);
  });

  it('the player over the pebble scores it and the parked second hole does not', () => {
    const pebble = isolated('pebble');
    const totals = framesMulti(300, [hole(0, pebble.pos.x, pebble.pos.z), hole(1, AWAY.x, AWAY.z)]);
    expect(propPhases.get(pebble.uid)).toBe('gone');
    expect(totals[0]).toBe(pebblePoints);
    expect(totals[1]).toBe(0);
  });

  it('a prop both holes could take goes to the nearer hole', () => {
    const pebble = isolated('pebble');
    const c = centreOf(pebble.uid);
    const totals = framesMulti(300, [hole(0, c.x + 0.6, c.z), hole(1, c.x - 0.3, c.z)]);
    expect(propPhases.get(pebble.uid)).toBe('gone');
    expect(totals).toEqual([0, pebblePoints]);
  });

  it('a dead heat goes to the lower id, whichever order the views come in', () => {
    const pebble = isolated('pebble');
    const c = centreOf(pebble.uid);
    const totals = framesMulti(300, [hole(1, c.x - 0.5, c.z), hole(0, c.x + 0.5, c.z)]);
    expect(propPhases.get(pebble.uid)).toBe('gone');
    expect(totals[0]).toBe(pebblePoints);
    expect(totals[1]).toBe(0);
  });
});

describe('ownership', () => {
  it('records the hole a pit prop belongs to and clears it on reset', () => {
    const pebble = isolated('pebble');
    expect(propOwners[pebble.uid]).toBe(NO_OWNER);
    framesMulti(1, [{ ...AWAY, id: 0 }, hole(1, pebble.pos.x, pebble.pos.z)]);
    expect(propPhases.get(pebble.uid)).toBe('pit');
    expect(propOwners[pebble.uid]).toBe(1);
    resetGame();
    expect(placedProps.every((p) => propOwners[p.uid] === NO_OWNER)).toBe(true);
  });

  it('keeps the single-hole helper summing the same total', () => {
    const pebble = isolated('pebble');
    expect(frames(300, hole(0, pebble.pos.x, pebble.pos.z))).toBe(pebblePoints);
  });
});

describe('per-hole velocity', () => {
  const at = (a: number[], b: number[]) => [
    { id: 0, x: a[0]!, z: a[1]!, radius: 1.5, tier: 0, dt: 0.1 },
    { id: 1, x: b[0]!, z: b[1]!, radius: 1.5, tier: 0, dt: 0.1 },
  ];

  it('measures each hole from its own movement and starts at zero after a reset', () => {
    resetPitControl();
    const first = holeVelocities(at([0, 0], [10, 0]));
    expect(first.map((v) => [v.x, v.z])).toEqual([[0, 0], [0, 0]]);
    const next = holeVelocities(at([0.1, 0], [10, 0.2]));
    expect(next[0]!.x).toBeCloseTo(1, 5);
    expect(next[0]!.z).toBeCloseTo(0, 5);
    expect(next[1]!.x).toBeCloseTo(0, 5);
    expect(next[1]!.z).toBeCloseTo(2, 5);
    resetPitControl();
    expect(holeVelocities(at([5, 5], [6, 6])).map((v) => [v.x, v.z])).toEqual([[0, 0], [0, 0]]);
  });
});

describe('carry and backstops follow the owner', () => {
  it('a pebble in the second hole rides with it at 6 u/s and only that hole scores', () => {
    const pebble = isolated('pebble');
    const away = Math.hypot(pebble.pos.x, pebble.pos.z);
    const dir = { x: pebble.pos.x / away, z: pebble.pos.z / away };
    framesMulti(6, [{ ...AWAY, id: 0 }, hole(1, pebble.pos.x, pebble.pos.z)]);
    let widest = 0;
    const totals = [0, 0];
    for (let i = 1; i <= 120 && propPhases.get(pebble.uid) !== 'gone'; i++) {
      const second = hole(1, pebble.pos.x + dir.x * 0.1 * i, pebble.pos.z + dir.z * 0.1 * i);
      const got = framesMulti(1, [{ ...AWAY, id: 0 }, second]);
      totals[0]! += got[0] ?? 0;
      totals[1]! += got[1] ?? 0;
      if (propPhases.get(pebble.uid) !== 'pit') continue;
      const o = pebble.uid * POSE_STRIDE;
      widest = Math.max(widest, Math.hypot(poses[o]! - second.x, poses[o + 2]! - second.z));
    }
    expect(propPhases.get(pebble.uid)).toBe('gone');
    expect(widest).toBeLessThan(1.5);
    expect(totals).toEqual([0, pebblePoints]);
  });

  it('a pit prop lost below the world is retired and credited to its owner', () => {
    const pebble = isolated('pebble');
    const views = [{ ...AWAY, id: 0 }, hole(1, pebble.pos.x, pebble.pos.z)];
    for (let i = 0; i < 30 && propPhases.get(pebble.uid) !== 'pit'; i++) framesMulti(1, views);
    expect(propOwners[pebble.uid]).toBe(1);
    debugTeleport(pebble.uid, -25);
    const totals = framesMulti(1, views);
    expect(propPhases.get(pebble.uid)).toBe('gone');
    expect(totals[0]).toBe(0);
    expect(totals[1]).toBe(pebblePoints);
  });
});
