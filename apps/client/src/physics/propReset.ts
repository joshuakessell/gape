import { REST_GROUPS } from '@gape/shared';
import { type PropBodies, poseAt } from './propBodies';

let resetCount = 0;

/** How many bodies the last resetPropBodies put back. */
export function lastResetCount(): number {
  return resetCount;
}

// One body back at its seed: no velocity, enabled, in the rest groups, flags cleared.
function restoreBody(pb: PropBodies, uid: number): void {
  const body = pb.bodies[uid]!;
  const p = poseAt(uid);
  body.setEnabled(true);
  body.setTranslation({ x: p.x, y: p.y, z: p.z }, false);
  body.setRotation({ x: p.qx, y: p.qy, z: p.qz, w: p.qw }, false);
  body.setLinvel({ x: 0, y: 0, z: 0 }, false);
  body.setAngvel({ x: 0, y: 0, z: 0 }, false);
  for (const c of pb.colliders[uid]!) c.setCollisionGroups(REST_GROUPS);
  pb.awake[uid] = 0;
  pb.touched[uid] = 0;
}

/**
 * Put every body a round touched back at its seeded pose. Untouched bodies are still asleep at
 * their seeds, so they are left alone. Returns the bodies it reset: the caller steps once and
 * sleeps only those (Pitfall 6).
 */
export function resetPropBodies(pb: PropBodies): number[] {
  const reset: number[] = [];
  for (let uid = 0; uid < pb.bodies.length; uid++) {
    if (pb.touched[uid] === 0) continue;
    restoreBody(pb, uid);
    reset.push(uid);
  }
  resetCount = reset.length;
  return reset;
}
