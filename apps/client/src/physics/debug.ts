// Test and DEV-tuning hooks on the prop bodies. Kept out of world.ts, which owns the
// simulation state, so production code has no reason to import them.
import { placedProps, poses, POSE_STRIDE, propPhases, markGone } from '../game/propsRuntime';
import { propBodiesOrNull } from './world';
import { kick } from './wobble';

/** Give one prop a wobble kick on side 1 or -1; does nothing before the engine is ready. */
export function kickProp(uid: number, side: number): void {
  const props = propBodiesOrNull();
  if (props) kick(props, uid, side);
}

/** A body's vertical speed; 0 before the engine is ready. */
export function bodyVelocityY(uid: number): number {
  return propBodiesOrNull()?.bodies[uid]?.linvel().y ?? 0;
}

/** Set a body's height and wake it; does nothing before the engine is ready. */
export function debugTeleport(uid: number, y: number): void {
  const body = propBodiesOrNull()?.bodies[uid];
  if (!body) return;
  const t = body.translation();
  body.setTranslation({ x: t.x, y, z: t.z }, true);
  propBodiesOrNull()!.touched[uid] = 1;
}

/**
 * Clear every other prop within `radius` (horizontal) of the subject: disable its body and mark it gone
 * without points. Lets a test hold one subject alone on the dense city; resetGame brings them back.
 * Returns how many were cleared (0 before the engine is ready).
 */
export function isolate(uid: number, radius = 6): number {
  const props = propBodiesOrNull();
  if (!props) return 0;
  const at = uid * POSE_STRIDE;
  let cleared = 0;
  for (const other of placedProps) {
    if (other.uid === uid || propPhases.get(other.uid) === 'gone') continue;
    const o = other.uid * POSE_STRIDE;
    if (Math.hypot(poses[o]! - poses[at]!, poses[o + 2]! - poses[at + 2]!) > radius) continue;
    props.bodies[other.uid]?.setEnabled(false);
    props.touched[other.uid] = 1;
    markGone(other.uid);
    cleared += 1;
  }
  return cleared;
}

/** Put one body to sleep where it is (test hook); does nothing before the engine is ready. */
export function sleepBody(uid: number): void {
  propBodiesOrNull()?.bodies[uid]?.sleep();
}
