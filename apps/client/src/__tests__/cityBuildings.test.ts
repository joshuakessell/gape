import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MANIFEST } from '../content/manifest';
import { propPhases } from '../game/propsRuntime';
import { resetGame } from '../game/session';
import { bootPhysics, frames, isolated, poseY, tiltDegrees } from './physicsKit';

const points = (defId: string): number => MANIFEST.props.find((d) => d.id === defId)!.points;

beforeAll(bootPhysics);
beforeEach(resetGame);

/** Hole centred on a prop at the given radius and tier; returns what the prop did over n frames. */
function hold(prop: { uid: number; pos: { x: number; z: number } }, view: { radius: number; tier: number }, n: number) {
  const hole = { x: prop.pos.x, z: prop.pos.z, ...view };
  const rest = poseY(prop.uid);
  const out = { points: 0, tilt: 0, shift: 0, goneAt: -1 };
  for (let i = 0; i < n && out.goneAt < 0; i++) {
    out.points += frames(1, hole);
    out.tilt = Math.max(out.tilt, tiltDegrees(prop.uid));
    out.shift = Math.max(out.shift, Math.abs(poseY(prop.uid) - rest));
    if (propPhases.get(prop.uid) === 'gone') out.goneAt = i;
  }
  return out;
}

describe('towers', () => {
  it('stay on their lot, rocking, under a Crater-size hole', () => {
    const tower = isolated('tower');
    const run = hold(tower, { radius: 3.8, tier: 3 }, 300);
    expect(run.goneAt).toBe(-1);
    expect(propPhases.get(tower.uid)).not.toBe('gone');
    expect(run.points).toBe(0);
    expect(run.tilt > 0.5 || run.shift > 0.02).toBe(true);
  });

  it('drop in and score at Abyss size', () => {
    const tower = isolated('tower');
    const run = hold(tower, { radius: 5.2, tier: 4 }, 300);
    expect(run.goneAt).toBeGreaterThanOrEqual(0);
    expect(run.points).toBeGreaterThanOrEqual(60);
    expect(run.points).toBe(points('tower'));
  });
});

describe('buildings', () => {
  it('resist a Sinkhole-size hole', () => {
    const building = isolated('building');
    const run = hold(building, { radius: 2.7, tier: 2 }, 300);
    expect(run.goneAt).toBe(-1);
    expect(run.points).toBe(0);
  });

  it('drop in and score at Crater size', () => {
    const building = isolated('building');
    const run = hold(building, { radius: 3.8, tier: 3 }, 300);
    expect(run.goneAt).toBeGreaterThanOrEqual(0);
    expect(run.points).toBeGreaterThanOrEqual(28);
    expect(run.points).toBe(points('building'));
  });
});
