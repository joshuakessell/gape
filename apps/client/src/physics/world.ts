import { GRAVITY_Y, MAX_SUBSTEPS, PHYSICS_STEP } from '@gape/shared';
import type { World } from '@dimforge/rapier3d-compat';
import { START_RADIUS } from '../holeState';
import { propPhases } from '../game/propsRuntime';
import {
  type HoleView,
  type PropBodies,
  createPropBodies,
  scoreFallen,
  syncPoses,
  updatePhases,
} from './propBodies';
import type { Rapier } from './rapierLoader';
import { freeRings, initRings, ringSlot, setHoleRings, settleRings, stepRings, syncRings } from './rings';
import { beginVisits } from './activeSet';
import { type HoleVelocity, controlPit, holeVelocity, resetPitControl, retireAll } from './pitControl';
import { statsOf } from './physicsStats';
import { resetPropBodies } from './propReset';
import { readTiming, recordInit, recordStep } from './physicsTiming';
import { resetWobble } from './wobble';
import { addGround, addWalls } from './worldStatic';

interface PhysicsState {
  world: World | null;
  props: PropBodies | null;
  accumulator: number;
}

// One world for the whole page; created once after the engine loads.
const state: PhysicsState = { world: null, props: null, accumulator: 0 };
const NO_POINTS: readonly number[] = Object.freeze([]);
/** Points scored this frame by hole id; one array reused every frame. */
const frameScores: number[] = [];

// Bodies created asleep all wake on the first step: step once, then sleep them
// again so the whole city costs almost nothing until the hole reaches it.
function settleSleep(world: World, props: PropBodies, uids: readonly number[]): void {
  world.step();
  for (const uid of uids) props.bodies[uid]!.sleep();
}

// Everything that can throw, so createPhysics can free the world when it does.
function buildWorld(R: Rapier, world: World): PropBodies {
  world.timestep = PHYSICS_STEP;
  addGround(R, world);
  addWalls(R, world);
  initRings(R, world, START_RADIUS);
  const props = createPropBodies(R, world);
  settleSleep(world, props, props.bodies.map((_, uid) => uid));
  return props;
}

/** Build the world, ground and prop bodies once; later calls do nothing. A failed build frees its half-made world before it rethrows. */
export function createPhysics(R: Rapier): void {
  if (state.world) return;
  const began = performance.now();
  const world = new R.World({ x: 0, y: GRAVITY_Y, z: 0 });
  try {
    state.props = buildWorld(R, world);
    state.world = world;
  } catch (e) {
    freeRings();
    world.free();
    throw e;
  }
  recordInit(performance.now() - began);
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

interface StepCtx {
  world: World;
  props: PropBodies;
  hv: HoleVelocity;
}

function controlPits(props: PropBodies, hv: HoleVelocity): void {
  for (let uid = 0; uid < props.bodies.length; uid++) {
    if (propPhases.get(uid) === 'pit') controlPit(props, uid, hv);
  }
}

function runSteps(ctx: StepCtx, views: readonly HoleView[]): void {
  state.accumulator += views[0]!.dt;
  const n = substepsFor(state.accumulator);
  for (let i = 0; i < n; i++) {
    stepRings(views, (i + 1) / n);
    controlPits(ctx.props, ctx.hv);
    ctx.world.step();
    state.accumulator -= PHYSICS_STEP;
  }
  if (n > 0) settleRings(views);
  if (n === MAX_SUBSTEPS) state.accumulator = 0; // drop time beyond the cap instead of spiralling
}

/**
 * Advance the world by one frame (timed for the DEV readout). Returns the points each hole scored this
 * frame, indexed by hole id (one array reused every frame, zero for a hole that scored nothing).
 */
export function stepPhysics(views: readonly HoleView[]): readonly number[] {
  if (!state.world) return NO_POINTS;
  const began = performance.now();
  const scored = stepFrame(views);
  recordStep(performance.now() - began);
  return scored;
}

// A zeroed points array as long as the largest hole id plus one.
function freshScores(views: readonly HoleView[]): number[] {
  frameScores.length = views.reduce((n, v) => Math.max(n, v.id + 1), 0);
  return frameScores.fill(0);
}

function stepFrame(views: readonly HoleView[]): readonly number[] {
  const { world, props } = state;
  if (!world || !props || views.length === 0) return NO_POINTS;
  syncRings(views);
  beginVisits();
  updatePhases(props, views);
  runSteps({ world, props, hv: holeVelocity(views[0]!) }, views);
  syncPoses(props);
  const scored = freshScores(views);
  scoreFallen(props, scored);
  retireAll(props, views[0]!, scored);
  return scored;
}

/** Put every body back at its seeded pose, asleep, and the ring at the hole's start (Play Again). */
export function resetPhysics(hole: { x: number; z: number; radius: number }): void {
  const { world, props } = state;
  if (!world || !props) return;
  setHoleRings([{ id: 0, x: hole.x, z: hole.z, radius: hole.radius }]);
  state.accumulator = 0;
  resetWobble();
  resetPitControl();
  // Modified bodies wake on the next step, so step once then sleep them (Pitfall 1); untouched ones are still asleep.
  settleSleep(world, props, resetPropBodies(props));
}

/** Engine init time and the mean and max step time over the last 60 frames (zeros before boot). */
export function physicsTiming(): { initMs: number; stepMeanMs: number; stepMaxMs: number } {
  return readTiming();
}

/** The prop bodies, or null before the engine is ready (for physics/debug.ts). */
export function propBodiesOrNull(): PropBodies | null {
  return state.props;
}

/** Counts and drift for tests and debugging (walks every body: never call it per frame). */
export function physicsStats() {
  return statsOf(state.props, ringSlot(0));
}
