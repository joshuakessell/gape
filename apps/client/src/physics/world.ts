import {
  GRAVITY_Y,
  GROUND_FRICTION,
  GROUND_GROUPS,
  GROUND_HALF_EXTENT,
  MAX_SUBSTEPS,
  PHYSICS_STEP,
  RING_TELEPORT,
  WALL_GROUPS,
  WALL_HALF_HEIGHT,
  WALL_HALF_THICKNESS,
  WALL_MARGIN,
} from '@gape/shared';
import type { World } from '@dimforge/rapier3d-compat';
import { PLAY_BOUNDS, START_RADIUS } from '../holeState';
import { placedProps, propPhases } from '../game/propsRuntime';
import {
  type HoleView,
  type PropBodies,
  createPropBodies,
  resetPropBodies,
  scoreFallen,
  syncPoses,
  updatePhases,
} from './propBodies';
import { type HoleBody, createHoleBody, moveHoleBody, placeHoleBody, resizeHoleBody } from './holeBody';
import type { Rapier } from './rapierLoader';
import { kick, resetWobble } from './wobble';

interface PhysicsState {
  world: World | null;
  props: PropBodies | null;
  ring: HoleBody | null;
  /** Where the ring was left after the last frame that stepped; the start of the next interpolation. */
  ringAt: { x: number; z: number };
  accumulator: number;
}

// One world for the whole page; created once after the engine loads.
const state: PhysicsState = { world: null, props: null, ring: null, ringAt: { x: 0, z: 0 }, accumulator: 0 };
const NO_POINTS: readonly number[] = Object.freeze([]);

function addGround(R: Rapier, world: World): void {
  const body = world.createRigidBody(R.RigidBodyDesc.fixed());
  const desc = R.ColliderDesc.cuboid(GROUND_HALF_EXTENT, 0.5, GROUND_HALF_EXTENT)
    .setTranslation(0, -0.5, 0)
    .setCollisionGroups(GROUND_GROUPS)
    .setFriction(GROUND_FRICTION);
  world.createCollider(desc, body);
}

function wallDesc(R: Rapier, half: { x: number; z: number }, at: { x: number; z: number }) {
  return R.ColliderDesc.cuboid(half.x, WALL_HALF_HEIGHT, half.z)
    .setTranslation(at.x, WALL_HALF_HEIGHT, at.z)
    .setCollisionGroups(WALL_GROUPS);
}

// Four fixed walls just outside the play area stop props in both phases.
function addWalls(R: Rapier, world: World): void {
  const { halfW, halfH } = PLAY_BOUNDS;
  const edgeX = halfW + WALL_MARGIN + WALL_HALF_THICKNESS;
  const edgeZ = halfH + WALL_MARGIN + WALL_HALF_THICKNESS;
  const long = { x: halfW + WALL_MARGIN + 2 * WALL_HALF_THICKNESS, z: WALL_HALF_THICKNESS };
  const wide = { x: WALL_HALF_THICKNESS, z: halfH + WALL_MARGIN + 2 * WALL_HALF_THICKNESS };
  const body = world.createRigidBody(R.RigidBodyDesc.fixed());
  world.createCollider(wallDesc(R, long, { x: 0, z: edgeZ }), body);
  world.createCollider(wallDesc(R, long, { x: 0, z: -edgeZ }), body);
  world.createCollider(wallDesc(R, wide, { x: edgeX, z: 0 }), body);
  world.createCollider(wallDesc(R, wide, { x: -edgeX, z: 0 }), body);
}

// Bodies created asleep all wake on the first step: step once, then sleep them
// again so the whole city costs almost nothing until the hole reaches it.
function settleSleep(world: World, props: PropBodies): void {
  world.step();
  for (const body of props.bodies) body.sleep();
}

/** Build the world, ground and prop bodies once; later calls do nothing. */
export function createPhysics(R: Rapier): void {
  if (state.world) return;
  const world = new R.World({ x: 0, y: GRAVITY_Y, z: 0 });
  world.timestep = PHYSICS_STEP;
  addGround(R, world);
  addWalls(R, world);
  state.ring = createHoleBody(R, world, START_RADIUS);
  const props = createPropBodies(R, world);
  settleSleep(world, props);
  state.props = props;
  state.world = world;
}

/** True once the world exists. */
export function isPhysicsReady(): boolean {
  return state.world !== null;
}

// Same loop as the stepping below, run ahead to learn how many substeps this frame holds.
function substepsFor(accumulator: number): number {
  let n = 0;
  while (accumulator >= PHYSICS_STEP && n < MAX_SUBSTEPS) {
    accumulator -= PHYSICS_STEP;
    n += 1;
  }
  return n;
}

// Resize the ring to the opening; a jump longer than RING_TELEPORT is a placement, so
// the ring is set down there instead of being swept through props (Pitfall 4).
function syncRing(ring: HoleBody, view: HoleView): void {
  resizeHoleBody(ring, view.radius);
  if (Math.hypot(view.x - state.ringAt.x, view.z - state.ringAt.z) <= RING_TELEPORT) return;
  placeHoleBody(ring, view.x, view.z);
  state.ringAt = { x: view.x, z: view.z };
}

function ringStep(ring: HoleBody, view: HoleView, k: number): void {
  const from = state.ringAt;
  moveHoleBody(ring, from.x + (view.x - from.x) * k, from.z + (view.z - from.z) * k);
}

function runSteps(world: World, ring: HoleBody, view: HoleView): void {
  state.accumulator += view.dt;
  const n = substepsFor(state.accumulator);
  for (let i = 0; i < n; i++) {
    ringStep(ring, view, (i + 1) / n);
    world.step();
    state.accumulator -= PHYSICS_STEP;
  }
  if (n > 0) state.ringAt = { x: view.x, z: view.z };
  if (n === MAX_SUBSTEPS) state.accumulator = 0; // drop time beyond the cap instead of spiralling
}

/** Advance the world by one frame; returns the points of every prop that fell in this frame. */
export function stepPhysics(view: HoleView): readonly number[] {
  const { world, props, ring } = state;
  if (!world || !props || !ring) return NO_POINTS;
  syncRing(ring, view);
  updatePhases(props, view);
  runSteps(world, ring, view);
  syncPoses(props);
  const scored = scoreFallen(props);
  return scored.length > 0 ? scored : NO_POINTS;
}

/** Put every body back at its seeded pose, asleep, and the ring at the hole's start (Play Again). */
export function resetPhysics(hole: { x: number; z: number; radius: number }): void {
  const { world, props, ring } = state;
  if (!world || !props || !ring) return;
  resizeHoleBody(ring, hole.radius);
  placeHoleBody(ring, hole.x, hole.z);
  state.ringAt = { x: hole.x, z: hole.z };
  state.accumulator = 0;
  resetWobble();
  resetPropBodies(props);
  settleSleep(world, props); // modified bodies wake on the next step, so step once then sleep (Pitfall 1)
}

/** Give one prop a wobble kick on side 1 or -1 (tests and DEV tuning); does nothing before the engine is ready. */
export function kickProp(uid: number, side: number): void {
  if (state.props) kick(state.props, uid, side);
}

function driftOf(props: PropBodies, uid: number): number {
  const placed = placedProps[uid]!;
  const t = props.bodies[uid]!.translation();
  return Math.hypot(t.x - placed.pos.x, t.y - props.dims[uid]!.halfHeight, t.z - placed.pos.z);
}

/** Counts and drift for tests and debugging. */
export function physicsStats() {
  const props = state.props;
  const handles = props ? props.bodies.map((b) => b.handle) : [];
  let enabled = 0;
  let awake = 0;
  let maxPoseDrift = 0;
  props?.bodies.forEach((body, uid) => {
    if (body.isEnabled()) enabled += 1;
    if (body.isEnabled() && !body.isSleeping()) awake += 1;
    if (propPhases.get(uid) !== 'gone') maxPoseDrift = Math.max(maxPoseDrift, driftOf(props, uid));
  });
  const at = state.ring?.body.translation();
  const ringRadius = state.ring?.radius ?? 0;
  return { ready: props !== null, bodies: handles.length, enabled, awake, handles, maxPoseDrift, ringRadius, ringX: at?.x ?? 0, ringZ: at?.z ?? 0 };
}
