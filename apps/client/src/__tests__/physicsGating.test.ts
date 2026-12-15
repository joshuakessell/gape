import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { propPhases } from '../game/propsRuntime';
import { resetGame } from '../game/session';
import { bootPhysics, byIsolation, frames } from './physicsKit';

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
