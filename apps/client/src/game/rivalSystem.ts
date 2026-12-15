// The rivals of a round: spawned at round start, each with a brain that decides at 5 Hz (staggered)
// and steers every frame with the player's own movement, containment and growth easing.
import {
  DECISION_INTERVAL,
  type MoveInput,
  OPENING_GRACE,
  type PropPick,
  type RivalConfig,
  type RivalMode,
  type Vec2,
  decide,
  easeRadius,
  firstDecisionAt,
  rivalRng,
  stageRadius,
  steerDir,
  stepHole,
} from '@gape/shared';
import { PLAY_BOUNDS, speedForRadius } from '../holeState';
import { type Rival, allHoles, clearRivals, holeById, holeStarts, rivals, setRivals, spawnRivals } from './holes';
import { recordAi } from './aiTiming';
import { bestProp } from './rivalSense';
import { graceSeconds } from './rivalTuning';
import { setHoleRings } from '../physics/rings';

interface Brain {
  rival: Rival;
  mode: RivalMode;
  goal: Vec2;
  target: string | null;
  nextAt: number;
  rng: () => number;
}

const brains: Brain[] = [];
// The round's tuning, copied at startRivals so a later config change waits for the next round.
const tuning = { aggression: 0, speed: 1 };
// The AI clock: the sum of the clamped frame times, so pause freezes it.
let clock = 0;
const pick: PropPick = { pos: { x: 0, z: 0 }, points: 0 };
// The stick input shared by every rival step, mutated in place.
const stick: MoveInput = { keyDir: { x: 0, z: 0 }, target: null, stickDir: { x: 0, z: 0 } };

function makeBrain(rival: Rival, count: number): Brain {
  return {
    rival,
    mode: 'wander',
    goal: { x: rival.pos.x, z: rival.pos.z },
    target: null,
    nextAt: firstDecisionAt(rival.index, count),
    rng: rivalRng(rival.index + 1),
  };
}

/** Spawn this round's rivals on spread road crossings, with their rim rings placed there. */
export function startRivals(config: Readonly<RivalConfig>): void {
  const list = spawnRivals(config.count);
  setRivals(list);
  brains.length = 0;
  brains.push(...list.map((r) => makeBrain(r, list.length)));
  tuning.aggression = config.aggression;
  tuning.speed = config.speed;
  clock = 0;
  if (list.length > 0) setHoleRings(holeStarts());
}

/** Remove every rival and brain (a reset or the Title). */
export function stopRivals(): void {
  brains.length = 0;
  if (rivals.length > 0) clearRivals();
}

function think(brain: Brain): void {
  const { rival } = brain;
  // The AI hunts from OPENING_GRACE on its own clock, so a shortened grace runs that clock ahead by the difference.
  const elapsed = clock + (OPENING_GRACE - graceSeconds());
  const input = { self: rival, holes: allHoles(), prop: bestProp(rival, pick), aggression: tuning.aggression, elapsed, bounds: PLAY_BOUNDS };
  const d = decide(input, brain.rng);
  brain.mode = d.mode;
  brain.goal.x = d.goal.x;
  brain.goal.z = d.goal.z;
  brain.target = d.target;
  brain.nextAt = Math.max(brain.nextAt + DECISION_INTERVAL, clock);
}

// A chase follows its victim's live position between decisions.
function goalOf(brain: Brain): Vec2 {
  const victim = brain.mode === 'chase' && brain.target ? holeById(brain.target) : undefined;
  return victim?.alive ? victim.pos : brain.goal;
}

function steer(brain: Brain, dt: number): void {
  const { rival } = brain;
  const speed = speedForRadius(rival.growth.radius) * tuning.speed;
  stick.stickDir = steerDir(rival.pos, goalOf(brain));
  rival.pos = stepHole(rival.pos, stick, { speed, dt, bounds: PLAY_BOUNDS });
}

// The opening glides to its stage's radius; a new growth object only when it moved.
function ease(rival: Rival, dt: number): void {
  const radius = easeRadius(rival.growth.radius, stageRadius(rival.growth.tier), dt);
  if (radius !== rival.growth.radius) rival.growth = { ...rival.growth, radius };
}

function runRivals(dt: number): void {
  clock += dt;
  for (const brain of brains) {
    if (!brain.rival.alive) continue;
    if (clock >= brain.nextAt) think(brain);
    steer(brain, dt);
    ease(brain.rival, dt);
  }
}

/** One frame of every alive rival: decide when due, steer, ease its opening. Called only mid-round; times itself for the DEV readout. */
export function stepRivals(dt: number): void {
  const began = performance.now();
  runRivals(dt);
  recordAi(performance.now() - began);
}
