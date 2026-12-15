import { type HoleCore, type PropPick, initialGrowth } from '@gape/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { POSE_STRIDE, placedProps, poses, propPhases, resetProps } from '../game/propsRuntime';
import { bestProp } from '../game/rivalSense';
import { byIsolation } from './physicsKit';

afterEach(resetProps);

const out = (): PropPick => ({ pos: { x: 0, z: 0 }, points: 0 });

function rivalAt(x: number, z: number, tier = 0): HoleCore {
  return { id: '1', pos: { x, z }, growth: { ...initialGrowth(1.5), tier }, alive: true };
}

// Every prop but the listed ones goes to 'gone', so a case sees only what it names.
function only(...uids: number[]): void {
  for (const uid of propPhases.keys()) if (!uids.includes(uid)) propPhases.set(uid, 'gone');
}

const poseX = (uid: number): number => poses[uid * POSE_STRIDE]!;
const poseZ = (uid: number): number => poses[uid * POSE_STRIDE + 2]!;

describe('bestProp', () => {
  it('picks the pebble 3 units away with its pose position and points', () => {
    const pebble = byIsolation('pebble')[0]!;
    only(pebble.uid);
    const pick = bestProp(rivalAt(poseX(pebble.uid) - 3, poseZ(pebble.uid)), out());
    expect(pick).not.toBeNull();
    expect(pick!.pos).toEqual({ x: poseX(pebble.uid), z: poseZ(pebble.uid) });
    expect(pick!.points).toBe(1);
  });

  it('never picks a prop in the pit or gone, and finds nothing when nothing is left', () => {
    const pebble = byIsolation('pebble')[0]!;
    only(pebble.uid);
    const rival = rivalAt(poseX(pebble.uid) - 3, poseZ(pebble.uid));
    propPhases.set(pebble.uid, 'pit');
    expect(bestProp(rival, out())).toBeNull();
    propPhases.set(pebble.uid, 'gone');
    expect(bestProp(rival, out())).toBeNull();
  });

  it('ignores a medium prop at the Pothole stage and takes it at the Manhole stage', () => {
    const bin = byIsolation('bin')[0]!;
    only(bin.uid);
    const rival = (tier: number) => rivalAt(poseX(bin.uid) - 3, poseZ(bin.uid), tier);
    expect(bestProp(rival(0), out())).toBeNull();
    expect(bestProp(rival(1), out())?.points).toBe(4);
  });

  it('finds a shoved prop where it lies and not once it is beyond the sense radius', () => {
    const pebble = byIsolation('pebble')[0]!;
    only(pebble.uid);
    const rival = rivalAt(poseX(pebble.uid) - 3, poseZ(pebble.uid));
    const shoved = poseX(pebble.uid) + 4;
    poses[pebble.uid * POSE_STRIDE] = shoved;
    expect(bestProp(rival, out())?.pos.x).toBe(shoved);
    poses[pebble.uid * POSE_STRIDE] = poseX(pebble.uid) + 40;
    expect(bestProp(rival, out())).toBeNull();
  });

  it('prefers the higher points per distance, not simply the nearest', () => {
    const near = (a: { pos: { x: number; z: number } }, b: { pos: { x: number; z: number } }) =>
      Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
    const pebbles = placedProps.filter((p) => p.defId === 'pebble');
    const pair = byIsolation('cone')
      .map((cone) => ({ cone, pebble: pebbles.find((p) => near(cone, p) < 8) }))
      .find((e) => e.pebble);
    const { cone, pebble } = pair!;
    only(cone.uid, pebble!.uid);
    const rival = rivalAt(poseX(cone.uid) - 5, poseZ(cone.uid));
    // The cone is 5 away (2 / 6), the pebble is shoved to 3 away (1 / 4): the farther cone wins.
    poses[pebble!.uid * POSE_STRIDE] = rival.pos.x;
    poses[pebble!.uid * POSE_STRIDE + 2] = rival.pos.z + 3;
    expect(bestProp(rival, out())?.points).toBe(2);
  });
});
