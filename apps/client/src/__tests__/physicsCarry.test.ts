import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { propPhases } from '../game/propsRuntime';
import { resetGame } from '../game/session';
import { speedForRadius } from '../holeState';
import { MANIFEST } from '../content/manifest';
import { bootPhysics, byIsolation, frames, poseY } from './physicsKit';

const points = (defId: string): number => MANIFEST.props.find((d) => d.id === defId)!.points;

beforeAll(bootPhysics);
beforeEach(resetGame);

describe('physics carry', () => {
  it('a crate in the opening rides a hole moving at full speed, never pops out, and scores once', () => {
    const crate = byIsolation('crate')[0]!;
    const radius = 2.7;
    const step = speedForRadius(radius) / 60;
    const view = { x: crate.pos.x, z: crate.pos.z, radius, tier: 2 };
    let total = 0;
    let entered = false;
    let returned = false;
    let maxY = -Infinity;
    for (let i = 0; i < 240 && propPhases.get(crate.uid) !== 'gone'; i++) {
      total += frames(1, { ...view, x: view.x + step * i });
      const phase = propPhases.get(crate.uid);
      if (phase === 'pit') entered = true;
      else if (entered && phase === 'rest') returned = true;
      if (entered) maxY = Math.max(maxY, poseY(crate.uid));
    }
    expect(entered).toBe(true);
    expect(returned).toBe(false);
    expect(maxY).toBeLessThanOrEqual(0.9 + 0.5);
    expect(propPhases.get(crate.uid)).toBe('gone');
    expect(total).toBe(points('crate'));
  });
});
