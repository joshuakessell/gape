import { type Bounds, type GrowthState, type Vec2, initialGrowth } from '@gape/shared';
import { CITY } from './content/city';

/**
 * Mutable singleton driving the scene. This is deliberately NOT React state:
 * it changes every frame and is read inside useFrame, so keeping it out of React
 * avoids per-frame re-renders (the #1 R3F perf cliff).
 *
 * growth.radius is the only hole size: the ground cutout shader, the rim mesh
 * and the swallow check all read it, so what is drawn is exactly what scores.
 */
export interface HoleState {
  /** Registry id: the player is always PLAYER_ID; rivals are numbered from 1. */
  id: string;
  /** False once the hole is swallowed; the player is alive from round start. */
  alive: boolean;
  pos: Vec2;
  growth: GrowthState;
  pressed: Set<string>;
  target: Vec2 | null;
}

/** Hole radius at the start of every round. */
export const START_RADIUS = 1.5;

/** The player's hole id in the registry (rivals are '1' and up). */
export const PLAYER_ID = '0';

export const holeState: HoleState = {
  id: PLAYER_ID,
  alive: true,
  pos: { x: 0, z: 0 },
  growth: initialGrowth(START_RADIUS),
  pressed: new Set<string>(),
  target: null,
};

/** Put the hole back at the centre at its starting size, in place. */
export function resetHole(): void {
  holeState.alive = true;
  holeState.pos = { x: 0, z: 0 };
  holeState.growth = initialGrowth(START_RADIUS);
  holeState.pressed.clear();
  holeState.target = null;
}

/** Play-area half-extents (centered on origin): the city's bounds. The hole clamps to these and the walls and ground slab follow. */
export const PLAY_BOUNDS: Bounds = CITY.bounds;

/** Hole travel speed in world units per second at the starting radius. */
export const HOLE_SPEED = 12;

/** Speed grows with the radius on the same exponent as the camera view, so crossing the screen takes the same time. */
export const SPEED_EXPONENT = 0.7;

/** Hole speed for a radius: HOLE_SPEED at the start size, never below it. */
export function speedForRadius(radius: number): number {
  return HOLE_SPEED * (Math.max(radius, START_RADIUS) / START_RADIUS) ** SPEED_EXPONENT;
}

/** Cap a single frame's dt so a tab refocus can't teleport the hole. */
export const MAX_DT = 0.05;
