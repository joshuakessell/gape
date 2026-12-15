import type { Bounds } from './movement.js';
import { clampToBounds } from './movement.js';
import type { Vec2 } from './vec2.js';
import { add, len, normalize, sub } from './vec2.js';

/** Within this distance of its goal a rival counts as arrived and stands still. */
export const ARRIVE_RADIUS = 0.25;
/** Nearest a wander goal can be. */
export const WANDER_MIN = 12;
/** Farthest a wander goal can be. */
export const WANDER_MAX = 24;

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
