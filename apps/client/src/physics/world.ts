import {
  GRAVITY_Y,
  GROUND_FRICTION,
  GROUND_GROUPS,
  GROUND_HALF_EXTENT,
  MAX_SUBSTEPS,
  PHYSICS_STEP,
  WALL_GROUPS,
  WALL_HALF_HEIGHT,
  WALL_HALF_THICKNESS,
  WALL_MARGIN,
} from '@gape/shared';
import type { World } from '@dimforge/rapier3d-compat';
import { PLAY_BOUNDS } from '../holeState';
import { placedProps, propPhases } from '../game/propsRuntime';
import { type HoleView, type PropBodies, createPropBodies, scoreFallen, syncPoses, updatePhases } from './propBodies';
import type { Rapier } from './rapierLoader';

interface PhysicsState {
  world: World | null;
  props: PropBodies | null;
  accumulator: number;
}

// One world for the whole page; created once after the engine loads.
const state: PhysicsState = { world: null, props: null, accumulator: 0 };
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
  const props = createPropBodies(R, world);
  settleSleep(world, props);
  state.props = props;
  state.world = world;
}

/** True once the world exists. */
export function isPhysicsReady(): boolean {
  return state.world !== null;
}

function runSteps(world: World, dt: number): void {
  state.accumulator += dt;
  let steps = 0;
  while (state.accumulator >= PHYSICS_STEP && steps < MAX_SUBSTEPS) {
    world.step();
    state.accumulator -= PHYSICS_STEP;
    steps += 1;
  }
  if (steps === MAX_SUBSTEPS) state.accumulator = 0; // drop time beyond the cap instead of spiralling
}

/** Advance the world by one frame; returns the points of every prop that fell in this frame. */
export function stepPhysics(view: HoleView): readonly number[] {
  const { world, props } = state;
  if (!world || !props) return NO_POINTS;
  updatePhases(props, view);
  runSteps(world, view.dt);
  syncPoses(props);
  const scored = scoreFallen(props);
  return scored.length > 0 ? scored : NO_POINTS;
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
  return { ready: props !== null, bodies: handles.length, enabled, awake, handles, maxPoseDrift };
}
