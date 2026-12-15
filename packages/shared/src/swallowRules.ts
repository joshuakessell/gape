import type { PropDef, PropShape } from './manifest.js';
import { WOBBLE_LEVER, WOBBLE_MIN_HALF_WIDTH } from './physicsConfig.js';

/** Where a prop is in its life: on the ground, over the opening, or swallowed. */
export type PropPhase = 'rest' | 'pit' | 'gone';

/** A rotation as a unit quaternion. */
export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

/** Collider half extents: halfWidth is the footprint radius, halfHeight is half the height. */
export interface BodyDims {
  shape: PropShape;
  halfWidth: number;
  halfHeight: number;
}

/** A pit prop must be this far beyond the opening edge before it can touch the ground again. */
export const LEAVE_MARGIN = 0.2;
/** How far below the ground a prop's lowest point may be and still regain ground collision. */
export const GROUND_EPS = 0.05;

/** Body half extents for a prop definition. */
export function dimsFor(def: PropDef): BodyDims {
  return { shape: def.shape, halfWidth: def.footprintRadius, halfHeight: def.height / 2 };
}

function lowestOfBox(d: BodyDims, y: number, q: Quat): number {
  const r10 = 2 * (q.x * q.y + q.w * q.z);
  const r11 = 1 - 2 * (q.x * q.x + q.z * q.z);
  const r12 = 2 * (q.y * q.z - q.w * q.x);
  return y - (Math.abs(r10) * d.halfWidth + Math.abs(r11) * d.halfHeight + Math.abs(r12) * d.halfWidth);
}

function lowestOfCone(d: BodyDims, y: number, r11: number): number {
  const apex = y + d.halfHeight * r11;
  const rim = y - d.halfHeight * r11 - d.halfWidth * Math.sqrt(Math.max(0, 1 - r11 * r11));
  return Math.min(apex, rim);
}

/**
 * Lowest world y of a body's shape, exact for box, cylinder and cone (apex at
 * local +Y). Used to know whether a prop sits in or below the ground.
 */
export function lowestPointY(d: BodyDims, y: number, q: Quat): number {
  if (d.shape === 'box') return lowestOfBox(d, y, q);
  const r11 = 1 - 2 * (q.x * q.x + q.z * q.z);
  if (d.shape === 'cone') return lowestOfCone(d, y, r11);
  return y - (Math.abs(r11) * d.halfHeight + d.halfWidth * Math.sqrt(Math.max(0, 1 - r11 * r11)));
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
