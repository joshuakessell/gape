import { WOBBLE_PERIOD, WOBBLE_SPEED, wobbleLever, wobbleSide } from '@gape/shared';
import { placedProps } from '../game/propsRuntime';
import type { PropBodies } from './propBodies';

/** Seconds each prop has been resisting; 0 means a fresh approach, which kicks at once. */
export const wobbleT = new Float32Array(placedProps.length);

/**
 * Nudge a body at its base edge: an upward impulse of mass times WOBBLE_SPEED,
 * `side` (1 or -1) picking the edge along x, so the prop rocks and never leaves the ground for long.
 */
export function kick(pb: PropBodies, uid: number, side: number): void {
  const body = pb.bodies[uid]!;
  const dims = pb.dims[uid]!;
  const at = body.translation();
  const point = { x: at.x + side * wobbleLever(Math.min(dims.halfWidth, dims.halfDepth)), y: at.y - dims.halfHeight, z: at.z };
  pb.touched[uid] = 1;
  body.applyImpulseAtPoint({ x: 0, y: body.mass() * WOBBLE_SPEED, z: 0 }, point, true);
}

/** Advance one resisting prop's wobble clock by dt and kick when a period begins. */
export function stepWobble(pb: PropBodies, uid: number, dt: number): void {
  const prev = wobbleT[uid]!;
  const next = prev + dt;
  wobbleT[uid] = next;
  const side = wobbleSide(prev, next, WOBBLE_PERIOD);
  if (side !== 0) kick(pb, uid, side);
}

/** Forget every wobble clock (Play Again). */
export function resetWobble(): void {
  wobbleT.fill(0);
}
