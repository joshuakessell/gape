// Test and DEV-tuning hooks on the prop bodies. Kept out of world.ts, which owns the
// simulation state, so production code has no reason to import them.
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
}
