import {
  type BodyDims,
  type PhaseInput,
  type PropDef,
  type PropPhase,
  PIT_GROUPS,
  PROP_ANGULAR_DAMPING,
  PROP_LINEAR_DAMPING,
  REST_GROUPS,
  dimsFor,
  lowestPointY,
  nextPhase,
  resists,
  scoreDepth,
  stageAllows,
} from '@gape/shared';
import type { Collider, RigidBody, World } from '@dimforge/rapier3d-compat';
import { MANIFEST } from '../content/manifest';
import { POSE_STRIDE, markGone, placedProps, poseState, poses, propPhases } from '../game/propsRuntime';
import type { Rapier } from './rapierLoader';
import { type ColliderCtx, createPropColliders } from './propColliders';
import { isIdleFar, noteVisit } from './activeSet';
import { stepWobble, wobbleT } from './wobble';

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
}

/** Where the hole is and how big its opening is this frame. */
export interface HoleView {
  x: number;
  z: number;
  radius: number;
  tier: number;
  dt: number;
}

const DEFS = new Map(MANIFEST.props.map((d) => [d.id, d]));

function poseAt(uid: number): { x: number; y: number; z: number; qx: number; qy: number; qz: number; qw: number } {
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
  const pb: PropBodies = { bodies: [], colliders: [], defs: [], dims: [], depth: [], awake };
  for (const placed of placedProps) addProp({ R, world }, placed.uid, pb);
  return pb;
}

function setGroups(pb: PropBodies, uid: number, groups: number): void {
  for (const c of pb.colliders[uid]!) c.setCollisionGroups(groups);
}

function setPhase(pb: PropBodies, uid: number, next: PropPhase): void {
  propPhases.set(uid, next);
  setGroups(pb, uid, next === 'pit' ? PIT_GROUPS : REST_GROUPS);
  if (next === 'pit') pb.bodies[uid]!.wakeUp();
}

function phaseInput(pb: PropBodies, uid: number, view: HoleView): PhaseInput {
  const phase = propPhases.get(uid) === 'pit' ? 'pit' : 'rest';
  const body = pb.bodies[uid]!;
  const t = body.translation();
  const dist = Math.hypot(t.x - view.x, t.z - view.z);
  const lowestY = lowestPointY(pb.dims[uid]!, t.y, body.rotation());
  const classAllowed = stageAllows(view.tier, pb.defs[uid]!.class);
  return { phase, classAllowed, dist, holeRadius: view.radius, lowestY };
}

/** What this frame's rules say about a live prop: the phase it moves to and whether it is a too-big prop under the hole. */
export function phaseDecision(pb: PropBodies, uid: number, view: HoleView): { next: PropPhase; resists: boolean } {
  const input = phaseInput(pb, uid, view);
  return { next: nextPhase(input), resists: resists(input) };
}

// A too-big prop under the hole rocks; stepping off or growing resets its clock so a new approach kicks at once.
function stepProp(pb: PropBodies, uid: number, view: HoleView): void {
  const { next, resists: rocks } = phaseDecision(pb, uid, view);
  if (next !== propPhases.get(uid)) setPhase(pb, uid, next);
  if (rocks) stepWobble(pb, uid, view.dt);
  else wobbleT[uid] = 0;
}

/**
 * Move props between rest and pit by where their centre sits relative to the opening; too-big props
 * wobble. Sleeping rest props clear of the hole cannot change, so they are skipped (see activeSet.ts).
 */
export function updatePhases(pb: PropBodies, view: HoleView): void {
  for (let uid = 0; uid < pb.bodies.length; uid++) {
    const phase = propPhases.get(uid);
    if (phase === undefined || phase === 'gone' || isIdleFar(pb, uid, view)) continue;
    noteVisit();
    stepProp(pb, uid, view);
  }
}

/** Disable every pit body whose centre is below its scored depth; returns each one's points. */
export function scoreFallen(pb: PropBodies): number[] {
  const scored: number[] = [];
  for (let uid = 0; uid < pb.bodies.length; uid++) {
    if (propPhases.get(uid) !== 'pit') continue;
    const body = pb.bodies[uid]!;
    if (body.translation().y >= pb.depth[uid]!) continue;
    body.setEnabled(false);
    markGone(uid);
    scored.push(pb.defs[uid]!.points);
  }
  return scored;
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
  return wasAwake || pb.awake[uid] === 1; // a body that just fell asleep is written one last time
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

/** Put every body back at its seeded pose with no velocity; the caller steps once and sleeps them. */
export function resetPropBodies(pb: PropBodies): void {
  for (let uid = 0; uid < pb.bodies.length; uid++) {
    const body = pb.bodies[uid]!;
    const p = poseAt(uid);
    body.setEnabled(true);
    body.setTranslation({ x: p.x, y: p.y, z: p.z }, false);
    body.setRotation({ x: p.qx, y: p.qy, z: p.qz, w: p.qw }, false);
    body.setLinvel({ x: 0, y: 0, z: 0 }, false);
    body.setAngvel({ x: 0, y: 0, z: 0 }, false);
    setGroups(pb, uid, REST_GROUPS);
    pb.awake[uid] = 0;
  }
}
