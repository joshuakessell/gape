// AI-02: several holes share one physics world. Each eats through its own ring, a prop goes to exactly
// one hole, and the points land on that hole's id.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MANIFEST } from '../content/manifest';
import { NO_OWNER, placedProps, propOwners, propPhases } from '../game/propsRuntime';
import { resetGame } from '../game/session';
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
