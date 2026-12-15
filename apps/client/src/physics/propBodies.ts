import {
  type BodyDims,
  type PropDef,
  type PropPhase,
  PIT_GROUPS,
  PROP_ANGULAR_DAMPING,
  PROP_LINEAR_DAMPING,
  REST_GROUPS,
  dimsFor,
  scoreDepth,
} from '@gape/shared';
import type { Collider, RigidBody, World } from '@dimforge/rapier3d-compat';
import { MANIFEST } from '../content/manifest';
import { NO_OWNER, POSE_STRIDE, markGone, placedProps, poseState, poses, propOwners, propPhases } from '../game/propsRuntime';
import type { Rapier } from './rapierLoader';
import { type ColliderCtx, createPropColliders } from './propColliders';
import { isIdleFar, noteVisit } from './activeSet';
import { capturingView, ownerView, phaseDecision, resistsUnderAny } from './capture';
import { stepWobble, wobbleT } from './wobble';

export { phaseDecision };

/** One rigid body per placed prop, in parallel arrays indexed by uid. */
export interface PropBodies {
  bodies: RigidBody[];
  /** Every collider of each prop (one per collider part). */
  colliders: Collider[][];
  defs: PropDef[];
  dims: BodyDims[];
  depth: number[];
  /** 1 while a body was awake at its last sync, so its final resting pose is written once. */
  awake: Uint8Array;
  /** 1 once a body's pose was written from the engine, its phase changed or it was disabled: Play Again resets only these. */
  touched: Uint8Array;
}

/** Where one hole is and how big its opening is this frame. */
export interface HoleView {
  /** The hole's id: 0 is the player, rivals follow. */
  id: number;
  x: number;
  z: number;
  radius: number;
  tier: number;
  dt: number;
}

const DEFS = new Map(MANIFEST.props.map((d) => [d.id, d]));

/** The seeded or last-written pose of a prop, read from the pose buffer. */
export function poseAt(uid: number): { x: number; y: number; z: number; qx: number; qy: number; qz: number; qw: number } {
  const o = uid * POSE_STRIDE;
  return { x: poses[o]!, y: poses[o + 1]!, z: poses[o + 2]!, qx: poses[o + 3]!, qy: poses[o + 4]!, qz: poses[o + 5]!, qw: poses[o + 6]! };
}

function bodyDesc(R: Rapier, uid: number) {
  const p = poseAt(uid);
  return R.RigidBodyDesc.dynamic()
    .setTranslation(p.x, p.y, p.z)
    .setRotation({ x: p.qx, y: p.qy, z: p.qz, w: p.qw })
    .setLinearDamping(PROP_LINEAR_DAMPING)
    .setAngularDamping(PROP_ANGULAR_DAMPING);
}

// The deepest any part can reach from the centre in any orientation is the half diagonal of the hull.
function depthOf(d: BodyDims): number {
  return scoreDepth(Math.hypot(d.halfWidth, d.halfDepth), d.halfHeight);
}

function addProp(ctx: ColliderCtx, uid: number, pb: PropBodies): void {
  const def = DEFS.get(placedProps[uid]!.defId)!;
  const dims = dimsFor(def);
  const body = ctx.world.createRigidBody(bodyDesc(ctx.R, uid));
  pb.bodies.push(body);
  pb.colliders.push(createPropColliders(ctx, body, def));
  pb.defs.push(def);
  pb.dims.push(dims);
  pb.depth.push(depthOf(dims));
}

/** Create one dynamic body per placed prop at its seeded pose. */
export function createPropBodies(R: Rapier, world: World): PropBodies {
  const awake = new Uint8Array(placedProps.length);
  const touched = new Uint8Array(placedProps.length);
  const pb: PropBodies = { bodies: [], colliders: [], defs: [], dims: [], depth: [], awake, touched };
  for (const placed of placedProps) addProp({ R, world }, placed.uid, pb);
  return pb;
}

function setGroups(pb: PropBodies, uid: number, groups: number): void {
  for (const c of pb.colliders[uid]!) c.setCollisionGroups(groups);
}

function setPhase(pb: PropBodies, uid: number, next: PropPhase): void {
  propPhases.set(uid, next);
  pb.touched[uid] = 1;
  setGroups(pb, uid, next === 'pit' ? PIT_GROUPS : REST_GROUPS);
  if (next === 'pit') pb.bodies[uid]!.wakeUp();
}

// A pit prop answers to its owner only: it goes back to rest once clear of its own hole. A prop whose
// owner has no view this frame is left as it is (the backstops end it).
function stepPit(pb: PropBodies, uid: number, views: readonly HoleView[]): void {
  const owner = ownerView(views, propOwners[uid]!);
  if (owner && phaseDecision(pb, uid, owner).next === 'rest') {
    setPhase(pb, uid, 'rest');
    propOwners[uid] = NO_OWNER;
  }
  wobbleT[uid] = 0;
}

// A resting prop goes to the nearest hole that takes it. Otherwise a too-big prop under any hole rocks;
// stepping off or growing resets its clock so a new approach kicks at once.
function stepRest(pb: PropBodies, uid: number, views: readonly HoleView[]): void {
  const taker = capturingView(pb, uid, views);
  if (taker) {
    setPhase(pb, uid, 'pit');
    propOwners[uid] = taker.id;
    wobbleT[uid] = 0;
  } else if (resistsUnderAny(pb, uid, views)) stepWobble(pb, uid, views[0]!.dt);
  else wobbleT[uid] = 0;
}

// Quiet and far from every hole: nothing about it can change this frame. Task 2 moves this to activeSet.ts.
function idleFarFromAll(pb: PropBodies, uid: number, views: readonly HoleView[]): boolean {
  return views.every((view) => isIdleFar(pb, uid, view));
}

/**
 * Move props between rest and pit by where their centre sits relative to each hole's opening, in one
 * pass over the props (a pass per hole would erase wobble clocks); too-big props wobble. Sleeping rest
 * props clear of every hole cannot change, so they are skipped (see activeSet.ts).
 */
export function updatePhases(pb: PropBodies, views: readonly HoleView[]): void {
  if (views.length === 0) return;
  for (let uid = 0; uid < pb.bodies.length; uid++) {
    const phase = propPhases.get(uid);
    if (phase === undefined || phase === 'gone' || idleFarFromAll(pb, uid, views)) continue;
    noteVisit();
    if (phase === 'pit') stepPit(pb, uid, views);
    else stepRest(pb, uid, views);
  }
}

/** Credit a prop's points to the hole that owns it; a hole with no entry in the frame's array scores nothing. */
export function creditOwner(uid: number, amount: number, points: number[]): void {
  const owner = propOwners[uid]!;
  if (owner >= 0 && owner < points.length) points[owner] = points[owner]! + amount;
}

/** Disable every pit body whose centre is below its scored depth and add its points to its owner's entry. */
export function scoreFallen(pb: PropBodies, points: number[]): void {
  for (let uid = 0; uid < pb.bodies.length; uid++) {
    if (propPhases.get(uid) !== 'pit') continue;
    const body = pb.bodies[uid]!;
    if (body.translation().y >= pb.depth[uid]!) continue;
    body.setEnabled(false);
    pb.touched[uid] = 1;
    markGone(uid);
    creditOwner(uid, pb.defs[uid]!.points, points);
  }
}

function writePose(body: RigidBody, uid: number): boolean {
  const t = body.translation();
  const q = body.rotation();
  const values = [t.x, t.y, t.z, q.x, q.y, q.z, q.w];
  if (!values.every(Number.isFinite)) return false; // keep the last good pose
  poses.set(values, uid * POSE_STRIDE);
  return true;
}

function needsWrite(pb: PropBodies, uid: number): boolean {
  const body = pb.bodies[uid]!;
  if (!body.isEnabled()) return false;
  const wasAwake = pb.awake[uid] === 1;
  pb.awake[uid] = body.isSleeping() ? 0 : 1;
  const moved = wasAwake || pb.awake[uid] === 1; // a body that just fell asleep is written one last time
  if (moved) pb.touched[uid] = 1;
  return moved;
}

/** Copy the pose of every moving body into the pose buffer; true when anything was written. */
export function syncPoses(pb: PropBodies): boolean {
  let wrote = false;
  for (let uid = 0; uid < pb.bodies.length; uid++) {
    if (needsWrite(pb, uid) && writePose(pb.bodies[uid]!, uid)) wrote = true;
  }
  if (wrote) poseState.version += 1;
  return wrote;
}
