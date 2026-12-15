import type { Bounds } from './movement.js';
import { clampToBounds } from './movement.js';
import type { Vec2 } from './vec2.js';
import { add, dist2, len, normalize, scale, sub } from './vec2.js';

/** Within this distance of its goal a rival counts as arrived and stands still. */
export const ARRIVE_RADIUS = 0.25;
/** How far ahead of itself a fleeing rival aims. */
export const FLEE_DISTANCE = 16;
/** Nearest a wander goal can be. */
export const WANDER_MIN = 12;
/** Farthest a wander goal can be. */
export const WANDER_MAX = 24;

/** Below this a clamped goal is still the intended point (the edge trap did not bite). */
const SAME_POINT = 1e-6;

/** Unit direction toward a goal, zero once within ARRIVE_RADIUS (the stick contract of stepHole). */
export function steerDir(pos: Vec2, goal: Vec2): Vec2 {
  const to = sub(goal, pos);
  return len(to) <= ARRIVE_RADIUS ? { x: 0, z: 0 } : normalize(to);
}

/** A random reachable point 12 to 24 units away along a random heading, kept inside the map. */
export function wanderGoal(pos: Vec2, rng: () => number, bounds: Bounds): Vec2 {
  const heading = rng() * 2 * Math.PI;
  const dist = WANDER_MIN + rng() * (WANDER_MAX - WANDER_MIN);
  const offset = { x: Math.cos(heading) * dist, z: Math.sin(heading) * dist };
  return clampToBounds(add(pos, offset), bounds);
}

/** Straight away from the threat; sitting on its centre, away means toward the map centre. */
function awayDir(pos: Vec2, threat: Vec2, toCentre: Vec2): Vec2 {
  const away = normalize(sub(pos, threat));
  if (away.x !== 0 || away.z !== 0) return away;
  return toCentre.x !== 0 || toCentre.z !== 0 ? toCentre : { x: 1, z: 0 };
}

/** The side step of a direction toward the map centre: the larger dot product, ccw on a tie. */
function turnToward(dir: Vec2, toCentre: Vec2): Vec2 {
  const ccw = { x: -dir.z, z: dir.x };
  const cw = { x: dir.z, z: -dir.x };
  const dot = (v: Vec2) => v.x * toCentre.x + v.z * toCentre.z;
  return dot(cw) > dot(ccw) ? cw : ccw;
}

/**
 * A point to run to, away from a larger hole. When the straight-away point would be clamped
 * by the map edge the rival would pin itself to the wall, so the direction turns 90 degrees
 * toward the map centre instead.
 */
export function fleeGoal(pos: Vec2, threatPos: Vec2, bounds: Bounds): Vec2 {
  const toCentre = normalize(scale(pos, -1));
  const away = awayDir(pos, threatPos, toCentre);
  const intended = add(pos, scale(away, FLEE_DISTANCE));
  const clamped = clampToBounds(intended, bounds);
  if (dist2(clamped, intended) <= SAME_POINT) return clamped;
  return clampToBounds(add(pos, scale(turnToward(away, toCentre), FLEE_DISTANCE)), bounds);
}
