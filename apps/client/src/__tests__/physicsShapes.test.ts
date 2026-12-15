import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { propPhases } from '../game/propsRuntime';
import { resetGame } from '../game/session';
import { MANIFEST } from '../content/manifest';
import { physicsStats } from '../physics/world';
import { bootPhysics, byIsolation, frames, lowestY } from './physicsKit';

const points = (defId: string): number => MANIFEST.props.find((d) => d.id === defId)!.points;
const hole = (p: { pos: { x: number; z: number } }, radius: number, tier: number) => ({ x: p.pos.x, z: p.pos.z, radius, tier });

beforeAll(bootPhysics);
beforeEach(resetGame);

describe('car (two box parts)', () => {
  it('rests on the ground and falls asleep with the hole away', () => {
    const car = byIsolation('car')[0]!;
    frames(120, { x: 0, z: 0, radius: 1.5, tier: 0 });
    expect(Math.abs(lowestY(car.uid))).toBeLessThan(0.01);
    expect(physicsStats().awake).toBe(0);
  });

  it('resists a Pothole hole centred on it: still there, nothing scored', () => {
    const car = byIsolation('car')[0]!;
    const total = frames(120, hole(car, 1.5, 0));
    expect(propPhases.get(car.uid)).not.toBe('gone');
    expect(total).toBe(0);
  });

  it('drops into a Sinkhole hole and scores its points', () => {
    const car = byIsolation('car')[0]!;
    const total = frames(240, hole(car, 2.7, 2));
    expect(propPhases.get(car.uid)).toBe('gone');
    expect(total).toBeGreaterThanOrEqual(points('car'));
  });
});

describe('tree (trunk and cone crown)', () => {
  it('rests on its trunk and falls asleep with the hole away', () => {
    const tree = byIsolation('tree')[0]!;
    frames(120, { x: 0, z: 0, radius: 1.5, tier: 0 });
    expect(Math.abs(lowestY(tree.uid))).toBeLessThan(0.01);
    expect(physicsStats().awake).toBe(0);
  });

  it('resists a radius 2.0 tier 1 hole centred on it: still there, nothing scored', () => {
    const tree = byIsolation('tree')[0]!;
    const total = frames(120, hole(tree, 2.0, 1));
    expect(propPhases.get(tree.uid)).not.toBe('gone');
    expect(total).toBe(0);
  });

  it('drops into a Sinkhole hole and scores its points', () => {
    const tree = byIsolation('tree')[0]!;
    const total = frames(240, hole(tree, 2.7, 2));
    expect(propPhases.get(tree.uid)).toBe('gone');
    expect(total).toBeGreaterThanOrEqual(points('tree'));
  });
});
