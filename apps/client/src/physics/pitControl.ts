import {
  PIT_MAX_HSPEED,
  RING_TELEPORT,
  carryWeight,
  clampPitVy,
  horizontalScale,
  isCommitted,
  lowestPointY,
  shouldRetire,
} from '@gape/shared';
import { markGone, placedProps, propPhases } from '../game/propsRuntime';
import { isIdleFar } from './activeSet';
import { type HoleView, type PropBodies, creditOwner } from './propBodies';

/** Horizontal velocity of the hole in units per second. */
export interface HoleVelocity {
  x: number;
  z: number;
}

/** Seconds each prop has spent committed below ground; the backstop in retireLost reads it. */
const committedT = new Float32Array(placedProps.length);
const NO_MOTION: HoleVelocity = Object.freeze({ x: 0, z: 0 });
let lastHole: { x: number; z: number } | null = null;

/**
 * The hole's velocity this frame, measured from how far its centre moved since the last frame.
 * Zero on the first frame after create or reset and across a placement jump.
 */
export function holeVelocity(view: HoleView): HoleVelocity {
  const from = lastHole;
  lastHole = { x: view.x, z: view.z };
  if (!from || view.dt <= 0) return NO_MOTION;
  const dx = view.x - from.x;
  const dz = view.z - from.z;
  if (Math.hypot(dx, dz) > RING_TELEPORT) return NO_MOTION;
  return { x: dx / view.dt, z: dz / view.dt };
}

/**
 * Before a substep, steady one prop in the opening: a prop that has dropped part-way in rides with
 * the hole (fully once the hole moves, not at all while it is parked, so a prop tipping over a
 * parked rim is free to move), then its upward speed and its horizontal speed relative to the hole
 * are capped, so a moving rim can neither throw it out nor leave it behind.
 */
export function controlPit(pb: PropBodies, uid: number, hv: HoleVelocity): void {
  const body = pb.bodies[uid]!;
  const t = body.translation();
  const v = body.linvel();
  const committed = isCommitted(lowestPointY(pb.dims[uid]!, t.y, body.rotation()));
  const keep = committed ? 1 - carryWeight(Math.hypot(hv.x, hv.z)) : 1;
  const rx = (v.x - hv.x) * keep;
  const rz = (v.z - hv.z) * keep;
  const k = horizontalScale(rx, rz, PIT_MAX_HSPEED);
  const next = { x: hv.x + rx * k, y: clampPitVy(v.y), z: hv.z + rz * k };
  if (next.x !== v.x || next.y !== v.y || next.z !== v.z) body.setLinvel(next, true);
}

function advanceCommitted(pb: PropBodies, uid: number, dt: number): number {
  const body = pb.bodies[uid]!;
  const t = body.translation();
  const committed = isCommitted(lowestPointY(pb.dims[uid]!, t.y, body.rotation()));
  committedT[uid] = committed ? committedT[uid]! + dt : 0;
  return t.y;
}

/**
 * After the steps, end a prop that is lost: non-finite, below the world, or stuck in the opening
 * for too long. Returns the points to credit: a prop in the opening scores (its owner swallowed it),
 * a lost prop at rest is hidden for nothing.
 */
export function retireLost(pb: PropBodies, uid: number, dt: number): number {
  const y = advanceCommitted(pb, uid, dt);
  if (!shouldRetire(y, committedT[uid]!)) return 0;
  const points = propPhases.get(uid) === 'pit' ? pb.defs[uid]!.points : 0;
  pb.bodies[uid]!.setEnabled(false);
  pb.touched[uid] = 1;
  markGone(uid);
  committedT[uid] = 0;
  return points;
}

/**
 * Backstops after the steps: lost or stuck bodies end, and their points go to their owner's entry in the
 * frame's array. A sleeping rest prop clear of the hole is finite, above the kill depth and has a zero clock, so it is skipped.
 */
export function retireAll(pb: PropBodies, view: HoleView, scored: number[]): void {
  for (let uid = 0; uid < pb.bodies.length; uid++) {
    const phase = propPhases.get(uid);
    if (phase === undefined || phase === 'gone') continue;
    if (committedT[uid] === 0 && isIdleFar(pb, uid, view)) continue;
    creditOwner(uid, retireLost(pb, uid, view.dt), scored);
  }
}

/** Forget every committed clock and the last hole position (Play Again). */
export function resetPitControl(): void {
  committedT.fill(0);
  lastHole = null;
}
