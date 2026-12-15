import { STAGES, stageAllows } from '@gape/shared';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MANIFEST } from '../content/manifest';
import { propPhases } from '../game/propsRuntime';
import { resetGame } from '../game/session';
import { bootPhysics, frames, isolated, lowestY } from './physicsKit';

beforeAll(bootPhysics);
beforeEach(resetGame);

/** Frames a hole centred on a prop gets to swallow it (5 s at 60 fps; the slowest, a tower, needs well under that). */
const FRAMES = 300;

// Every archetype in the manifest gets a case, so a new row cannot ship without proving it sits on the
// ground and drops into a hole of the first stage that allows its class.
describe.each(MANIFEST.props.map((d) => [d.id, d] as const))('%s', (_id, def) => {
  const stage = STAGES.find((s) => stageAllows(s.index, def.class))!;

  it('rests on the ground with its lowest point at 0 once the world has booted', () => {
    const subject = isolated(def.id);
    frames(60, { x: 0, z: 0, radius: 1.5, tier: 0 });
    expect(Math.abs(lowestY(subject.uid))).toBeLessThan(0.01);
    expect(propPhases.get(subject.uid)).toBe('rest');
  });

  it(`drops in and scores its ${def.points} points under a ${stage.name} hole`, () => {
    const subject = isolated(def.id);
    const hole = { x: subject.pos.x, z: subject.pos.z, radius: stage.radius, tier: stage.index };
    let points = 0;
    for (let i = 0; i < FRAMES && propPhases.get(subject.uid) !== 'gone'; i++) points += frames(1, hole);
    expect(propPhases.get(subject.uid)).toBe('gone');
    expect(points).toBeGreaterThanOrEqual(def.points);
  });
});
