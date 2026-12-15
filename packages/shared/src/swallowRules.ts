import { type PropDef, type PropPart, type PropShape, hullHalfDepth, partsOf } from './manifest.js';
import { CARRY_FULL_SPEED, KILL_Y, PIT_MAX_VY, PIT_TIMEOUT, WOBBLE_LEVER, WOBBLE_MIN_HALF_WIDTH } from './physicsConfig.js';

/** Where a prop is in its life: on the ground, over the opening, or swallowed. */
export type PropPhase = 'rest' | 'pit' | 'gone';

/** A rotation as a unit quaternion. */
export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

/** One collider part: half extents (halfX is the radius for round shapes) and its offset from the body centre. */
export interface PartDims {
  shape: PropShape;
  halfX: number;
  halfY: number;
  halfZ: number;
  offset: { x: number; y: number; z: number };
}

/**
 * Body dimensions. The hull fields (halfWidth is the footprint radius, halfDepth the half length along z,
 * halfHeight half the height) drive gating; `parts` are the collider parts the lowest point is taken over.
 */
export interface BodyDims {
  shape: PropShape;
  halfWidth: number;
  halfHeight: number;
  halfDepth: number;
  parts: PartDims[];
}

/** A pit prop must be this far beyond the opening edge before it can touch the ground again. */
export const LEAVE_MARGIN = 0.2;
/** How far below the ground a prop's lowest point may be and still regain ground collision. */
export const GROUND_EPS = 0.05;

function partDims(p: PropPart): PartDims {
  return { shape: p.shape, halfX: p.halfX, halfY: p.height / 2, halfZ: p.halfZ ?? p.halfX, offset: p.offset };
}

/** Body half extents for a prop definition: the hull plus one entry per collider part. */
export function dimsFor(def: PropDef): BodyDims {
  const parts = partsOf(def).filter((p) => p.collider !== false);
  return {
    shape: def.shape,
    halfWidth: def.footprintRadius,
    halfHeight: def.height / 2,
    halfDepth: hullHalfDepth(def),
    parts: parts.map(partDims),
  };
}

/** The second row of the body rotation: how local x, y and z each contribute to world height. */
interface Up {
  r10: number;
  r11: number;
  r12: number;
}

function lowestOfPart(p: PartDims, y: number, u: Up): number {
  const cy = y + u.r10 * p.offset.x + u.r11 * p.offset.y + u.r12 * p.offset.z;
  const flat = Math.sqrt(Math.max(0, 1 - u.r11 * u.r11));
  if (p.shape === 'box') return cy - (Math.abs(u.r10) * p.halfX + Math.abs(u.r11) * p.halfY + Math.abs(u.r12) * p.halfZ);
  if (p.shape === 'cone') return Math.min(cy + p.halfY * u.r11, cy - p.halfY * u.r11 - p.halfX * flat);
  return cy - (Math.abs(u.r11) * p.halfY + p.halfX * flat);
}

/**
 * Lowest world y of a body, the minimum over its collider parts, each at its own rotated offset
 * (exact for box, cylinder and cone, apex at local +Y). Used to know whether a prop sits in or below
 * the ground; the hull is never used here, since a wider hull would hold a prop in the pit.
 */
export function lowestPointY(d: BodyDims, y: number, q: Quat): number {
  const up: Up = {
    r10: 2 * (q.x * q.y + q.w * q.z),
    r11: 1 - 2 * (q.x * q.x + q.z * q.z),
    r12: 2 * (q.y * q.z - q.w * q.x),
  };
  return Math.min(...d.parts.map((p) => lowestOfPart(p, y, up)));
}

/** Inputs to the rest/pit decision for one prop. */
export interface PhaseInput {
  phase: 'rest' | 'pit';
  classAllowed: boolean;
  dist: number;
  holeRadius: number;
  lowestY: number;
}

/**
 * Rest to pit when an allowed prop's centre is strictly inside the opening.
 * Pit to rest only once clear of the opening by LEAVE_MARGIN and not below
 * ground, so a prop never pops up out of the ground.
 */
export function nextPhase(i: PhaseInput): 'rest' | 'pit' {
  if (i.phase === 'rest') return i.classAllowed && i.dist < i.holeRadius ? 'pit' : 'rest';
  const clear = i.dist > i.holeRadius + LEAVE_MARGIN;
  return clear && i.lowestY >= -GROUND_EPS ? 'rest' : 'pit';
}

/** Centre depth below which a pit prop counts as swallowed: no orientation leaves any part above ground. */
export function scoreDepth(halfWidth: number, halfHeight: number): number {
  return -(Math.hypot(halfWidth, halfHeight) + 0.1);
}

/** True for a resting prop its stage does not allow while its centre is over the opening: it wobbles. */
export function resists(i: PhaseInput): boolean {
  return i.phase === 'rest' && !i.classAllowed && i.dist < i.holeRadius;
}

/** Which side the next kick lands on: 1 or -1 when a period starts (the first frame included), else 0. */
export function wobbleSide(prevT: number, nextT: number, period: number): number {
  const starts = prevT === 0 || Math.floor(nextT / period) !== Math.floor(prevT / period);
  if (!starts) return 0;
  return Math.floor(nextT / period) % 2 === 0 ? 1 : -1;
}

/** Distance from the prop's centre at which a wobble kick is applied. */
export function wobbleLever(halfWidth: number): number {
  return WOBBLE_LEVER * Math.max(halfWidth, WOBBLE_MIN_HALF_WIDTH);
}

/** Upward speed of a prop in the opening, capped so the rim never throws it out. */
export function clampPitVy(vy: number): number {
  return Math.min(vy, PIT_MAX_VY);
}

/** Factor (at most 1) that brings a horizontal velocity down to `max` while keeping its direction. */
export function horizontalScale(vx: number, vz: number, max: number): number {
  const speed = Math.hypot(vx, vz);
  return speed <= max || speed === 0 ? 1 : max / speed;
}

/** True once a prop's lowest point is below ground by more than GROUND_EPS: it has dropped into the opening. */
export function isCommitted(lowestY: number): boolean {
  return lowestY < -GROUND_EPS;
}

/** True when a body must end: non-finite, below KILL_Y, or committed in the opening for longer than PIT_TIMEOUT. */
export function shouldRetire(y: number, committedSeconds: number): boolean {
  return !Number.isFinite(y) || y < KILL_Y || committedSeconds > PIT_TIMEOUT;
}

/**
 * How much of the hole's velocity a committed prop takes on (0 to 1): a parked hole carries nothing,
 * so a prop tipping over its rim can move; a hole at CARRY_FULL_SPEED or faster carries it completely.
 */
export function carryWeight(holeSpeed: number): number {
  return Math.min(1, Math.max(0, holeSpeed / CARRY_FULL_SPEED));
}
