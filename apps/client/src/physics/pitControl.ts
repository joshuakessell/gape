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
import { markGone, placedProps, propOwners, propPhases } from '../game/propsRuntime';
import { isIdleFarAll } from './activeSet';
import { type HoleView, type PropBodies, creditOwner } from './propBodies';

/** Horizontal velocity of the hole in units per second. */
export interface HoleVelocity {
  x: number;
  z: number;
}

/** Seconds each prop has spent committed below ground; the backstop in retireLost reads it. */
const committedT = new Float32Array(placedProps.length);
const NO_MOTION: HoleVelocity = Object.freeze({ x: 0, z: 0 });
/** Where each hole was last frame, by hole id; a hole with no entry has no history. */
const lastAt: ({ x: number; z: number } | undefined)[] = [];
/** One velocity object per hole id, rewritten every frame, and the array handed out. */
const moving: HoleVelocity[] = [];
const velocities: HoleVelocity[] = [];

// One hole's velocity from how far its centre moved since last frame; zero with no history and across a placement jump.
function velocityOf(view: HoleView): HoleVelocity {
  const out = (moving[view.id] ??= { x: 0, z: 0 });
  out.x = 0;
  out.z = 0;
  const from = lastAt[view.id];
  if (!from) {
    lastAt[view.id] = { x: view.x, z: view.z };
    return out;
  }
  const dx = view.x - from.x;
  const dz = view.z - from.z;
  if (view.dt > 0 && Math.hypot(dx, dz) <= RING_TELEPORT) {
    out.x = dx / view.dt;
    out.z = dz / view.dt;
  }
  from.x = view.x;
  from.z = view.z;
  return out;
}

/**
 * Every hole's horizontal velocity this frame in units per second, indexed by hole id (zero for an id
 * with no view). One array reused every frame; zero on a hole's first frame after create or reset.
 */
export function holeVelocities(views: readonly HoleView[]): readonly HoleVelocity[] {
  velocities.length = views.reduce((n, v) => Math.max(n, v.id + 1), 0);
  velocities.fill(NO_MOTION);
  for (const view of views) velocities[view.id] = velocityOf(view);
  return velocities;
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

/** Before a substep, steady every pit prop with the velocity of the hole that owns it (none when its owner has no view). */
export function controlPits(pb: PropBodies, hvs: readonly HoleVelocity[]): void {
  for (let uid = 0; uid < pb.bodies.length; uid++) {
    if (propPhases.get(uid) === 'pit') controlPit(pb, uid, hvs[propOwners[uid]!] ?? NO_MOTION);
  }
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
export function retireAll(pb: PropBodies, views: readonly HoleView[], scored: number[]): void {
  const dt = views[0]?.dt ?? 0;
  for (let uid = 0; uid < pb.bodies.length; uid++) {
    const phase = propPhases.get(uid);
    if (phase === undefined || phase === 'gone') continue;
    if (committedT[uid] === 0 && isIdleFarAll(pb, uid, views)) continue;
    creditOwner(uid, retireLost(pb, uid, dt), scored);
  }
}

/** Forget every committed clock and every hole's last position (Play Again). */
export function resetPitControl(): void {
  committedT.fill(0);
  lastAt.length = 0;
}
