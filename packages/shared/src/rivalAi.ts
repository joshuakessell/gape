import type { HoleCore } from './holes.js';
import { swallowGain } from './holes.js';
import { mulberry32 } from './layout.js';
import type { Bounds } from './movement.js';
import { fleeGoal, wanderGoal } from './rivalGoals.js';
import type { Vec2 } from './vec2.js';
import { dist2 } from './vec2.js';

/** What a rival is doing: heading for a prop, roaming, running from a larger hole, hunting a smaller one. */
export type RivalMode = 'seek' | 'wander' | 'flee' | 'chase';

/** The best swallowable prop a rival senses. */
export interface PropPick {
  pos: Vec2;
  points: number;
}

/** Everything one decision reads; the world data is gathered by the caller. */
export interface DecideInput {
  self: HoleCore;
  /** Every hole in the round, the player and this rival included. */
  holes: readonly HoleCore[];
  prop: PropPick | null;
  /** 0..1, the linear weight of the chase pull. */
  aggression: number;
  /** Round seconds so far (the AI clock); no hole is hunted before OPENING_GRACE. */
  elapsed: number;
  bounds: Bounds;
}

/** A decision: what to do, where to go, and which hole it is about (chased or fled). */
export interface Decision {
  mode: RivalMode;
  goal: Vec2;
  target: string | null;
}

/** Seconds between decisions of one rival (5 Hz). */
export const DECISION_INTERVAL = 0.2;
/** Sense radius of a zero-radius hole. */
export const SENSE_BASE = 10;
/** Sense radius gained per unit of hole radius. */
export const SENSE_PER_RADIUS = 3;
/**
 * Opening seconds of a round in which no rival hunts any hole and the player cannot be swallowed,
 * so a new player is never run down while still learning the controls.
 */
export const OPENING_GRACE = 25;
/** A larger hole is a threat once its centre is nearer than its radius plus this. */
export const FLEE_BUFFER = 4;
/** Constant seed base (no epoch mixing), so every round replays the same rival choices. */
export const RIVAL_SEED = 4242;

/** How far a hole of this radius looks for props: bounded, so a decision reads a few chunks. */
export function senseRadius(radius: number): number {
  return SENSE_BASE + SENSE_PER_RADIUS * radius;
}

/** Value of a prop: points per distance, the plus one keeping a prop underfoot finite. */
export function propUtility(points: number, dist: number): number {
  return points / (dist + 1);
}

/** Value of hunting a victim: aggression times what the swallow pays, per distance. */
export function chaseUtility(aggression: number, victimScore: number, dist: number): number {
  return (aggression * swallowGain(victimScore)) / (dist + 1);
}

/** When rival k of n first decides: spread over one interval so decisions never bunch up. */
export function firstDecisionAt(index: number, count: number): number {
  return count <= 0 ? 0 : (index / count) * DECISION_INTERVAL;
}

/** The decision stream of one rival id; the same id always replays the same draws. */
export function rivalRng(id: number): () => number {
  return mulberry32(RIVAL_SEED + id);
}

const nearest = (self: HoleCore, list: readonly HoleCore[]): HoleCore | undefined =>
  list.reduce<HoleCore | undefined>(
    (best, h) => (!best || dist2(self.pos, h.pos) < dist2(self.pos, best.pos) ? h : best),
    undefined,
  );

const others = (self: HoleCore, holes: readonly HoleCore[]) => holes.filter((h) => h.alive && h.id !== self.id);

/** The nearest strictly larger hole that is close enough to scare this one. */
function nearestThreat(self: HoleCore, holes: readonly HoleCore[]): HoleCore | undefined {
  const near = (h: HoleCore) =>
    h.growth.radius > self.growth.radius && dist2(self.pos, h.pos) < h.growth.radius + FLEE_BUFFER;
  return nearest(self, others(self, holes).filter(near));
}

/** The nearest strictly smaller hole, the player included. */
function nearestPrey(self: HoleCore, holes: readonly HoleCore[]): HoleCore | undefined {
  return nearest(self, others(self, holes).filter((h) => h.growth.radius < self.growth.radius));
}

/** Chase value of the nearest prey: zero without prey. */
function chasePull(input: DecideInput, prey: HoleCore | undefined): number {
  if (!prey) return 0;
  return chaseUtility(input.aggression, prey.growth.score, dist2(input.self.pos, prey.pos));
}

/** Seek value of the best prop with its once-per-decision jitter; zero without a prop. */
function seekPull(input: DecideInput, rng: () => number): number {
  if (!input.prop) return 0;
  const jitter = 0.9 + 0.2 * rng();
  return propUtility(input.prop.points, dist2(input.self.pos, input.prop.pos)) * jitter;
}

/**
 * One rival decision, pure and seeded: flee a larger hole that is near; otherwise (after the
 * opening OPENING_GRACE) chase a smaller one when that is worth more than the best prop; otherwise seek the prop; otherwise
 * wander. All randomness comes from the injected stream (one draw with a prop, two to wander),
 * never the global source or the clock.
 */
export function decide(input: DecideInput, rng: () => number): Decision {
  const { self, holes, bounds } = input;
  const threat = nearestThreat(self, holes);
  if (threat) return { mode: 'flee', goal: fleeGoal(self.pos, threat.pos, bounds), target: threat.id };
  const seek = seekPull(input, rng);
  const prey = input.elapsed >= OPENING_GRACE ? nearestPrey(self, holes) : undefined;
  const chase = chasePull(input, prey);
  if (prey && chase > 0 && chase > seek) return { mode: 'chase', goal: prey.pos, target: prey.id };
  if (input.prop) return { mode: 'seek', goal: input.prop.pos, target: null };
  return { mode: 'wander', goal: wanderGoal(self.pos, rng, bounds), target: null };
}
