import { GRAVITY_Y, MAX_SUBSTEPS, PHYSICS_STEP, RING_TELEPORT } from '@gape/shared';
import type { World } from '@dimforge/rapier3d-compat';
import { START_RADIUS } from '../holeState';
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
import { type HoleVelocity, controlPit, holeVelocity, resetPitControl, retireLost } from './pitControl';
import { readTiming, recordInit, recordStep } from './physicsTiming';
import { kick, resetWobble } from './wobble';
import { addGround, addWalls } from './worldStatic';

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

// Bodies created asleep all wake on the first step: step once, then sleep them
// again so the whole city costs almost nothing until the hole reaches it.
function settleSleep(world: World, props: PropBodies): void {
  world.step();
  for (const body of props.bodies) body.sleep();
}

/** Build the world, ground and prop bodies once; later calls do nothing. */
export function createPhysics(R: Rapier): void {
  if (state.world) return;
  const began = performance.now();
  const world = new R.World({ x: 0, y: GRAVITY_Y, z: 0 });
  world.timestep = PHYSICS_STEP;
  addGround(R, world);
  addWalls(R, world);
  state.ring = createHoleBody(R, world, START_RADIUS);
  const props = createPropBodies(R, world);
  settleSleep(world, props);
  state.props = props;
  state.world = world;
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

interface StepCtx {
  world: World;
  ring: HoleBody;
  props: PropBodies;
  hv: HoleVelocity;
}

function controlPits(props: PropBodies, hv: HoleVelocity): void {
  for (let uid = 0; uid < props.bodies.length; uid++) {
    if (propPhases.get(uid) === 'pit') controlPit(props, uid, hv);
  }
}

function runSteps(ctx: StepCtx, view: HoleView): void {
  state.accumulator += view.dt;
  const n = substepsFor(state.accumulator);
  for (let i = 0; i < n; i++) {
    ringStep(ctx.ring, view, (i + 1) / n);
    controlPits(ctx.props, ctx.hv);
    ctx.world.step();
    state.accumulator -= PHYSICS_STEP;
  }
  if (n > 0) state.ringAt = { x: view.x, z: view.z };
  if (n === MAX_SUBSTEPS) state.accumulator = 0; // drop time beyond the cap instead of spiralling
}

// Backstops after the steps: lost or stuck bodies end, and their points join the frame's.
function retireAll(props: PropBodies, dt: number, scored: number[]): void {
  for (let uid = 0; uid < props.bodies.length; uid++) {
    const phase = propPhases.get(uid);
    if (phase === undefined || phase === 'gone') continue;
    const points = retireLost(props, uid, dt);
    if (points > 0) scored.push(points);
  }
}

/** Advance the world by one frame (timed for the DEV readout); returns the points of every prop that fell in. */
export function stepPhysics(view: HoleView): readonly number[] {
  if (!state.world) return NO_POINTS;
  const began = performance.now();
  const scored = stepFrame(view);
  recordStep(performance.now() - began);
  return scored;
}

function stepFrame(view: HoleView): readonly number[] {
  const { world, props, ring } = state;
  if (!world || !props || !ring) return NO_POINTS;
  syncRing(ring, view);
  updatePhases(props, view);
  runSteps({ world, ring, props, hv: holeVelocity(view) }, view);
  syncPoses(props);
  const scored = scoreFallen(props);
  retireAll(props, view.dt, scored);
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
  resetPitControl();
  resetPropBodies(props);
  settleSleep(world, props); // modified bodies wake on the next step, so step once then sleep (Pitfall 1)
}

/** Give one prop a wobble kick on side 1 or -1 (tests and DEV tuning); does nothing before the engine is ready. */
export function kickProp(uid: number, side: number): void {
  if (state.props) kick(state.props, uid, side);
}

/** Engine init time and the mean and max step time over the last 60 frames (zeros before boot). */
export function physicsTiming(): { initMs: number; stepMeanMs: number; stepMaxMs: number } {
  return readTiming();
}

/** A body's vertical speed (tests); 0 before the engine is ready. */
export function bodyVelocityY(uid: number): number {
  return state.props?.bodies[uid]?.linvel().y ?? 0;
}

/** Set a body's height and wake it (tests only); does nothing before the engine is ready. */
export function debugTeleport(uid: number, y: number): void {
  const body = state.props?.bodies[uid];
  if (!body) return;
  const t = body.translation();
  body.setTranslation({ x: t.x, y, z: t.z }, true);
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
