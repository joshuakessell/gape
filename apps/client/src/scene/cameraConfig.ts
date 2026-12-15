// Fixed iso camera offset from the hole, used by the camera rig and by the
// touch-stick mapping so steering always matches the view. Kept free of
// three.js imports so node tests can load it.
import { RING_DEPTH, STAGES } from '@gape/shared';

export const CAMERA_OFFSET = { x: 18, y: 26, z: 18 } as const;

/** World units visible across the short side of the screen, in either orientation. */
export const VIEW_UNITS_SHORT_SIDE = 18;

/** Hole radius at which the view is exactly VIEW_UNITS_SHORT_SIDE. */
export const VIEW_RADIUS_REF = 1.5;

/** How fast the view grows with the hole radius; the hole speed uses the same exponent. */
export const VIEW_EXPONENT = 0.7;

/** Short-side view size for a hole radius: grows as (radius / ref)^0.7, never below the reference view. */
export function viewUnitsForRadius(radius: number): number {
  return VIEW_UNITS_SHORT_SIDE * (Math.max(radius, VIEW_RADIUS_REF) / VIEW_RADIUS_REF) ** VIEW_EXPONENT;
}

/** Orthographic zoom for a canvas size and hole radius; 1 until the canvas has a real size. */
export function zoomForViewport(width: number, height: number, radius = VIEW_RADIUS_REF): number {
  const short = Math.min(width, height);
  if (!Number.isFinite(short) || short <= 0) return 1;
  return short / viewUnitsForRadius(radius);
}

/** Longest over shortest screen side we plan for: a 19.5:9 phone is about 2.17. */
export const MAX_ASPECT = 2.2;

/**
 * How far past the hole, along x or z, the ground must reach to fill the farthest screen
 * corner. Portrait is the worse case: the long side runs up the screen, and the iso tilt
 * stretches it by 1 / sin(elevation) on the ground.
 */
export function viewReach(radius: number, aspect = MAX_ASPECT): number {
  const half = viewUnitsForRadius(radius) / 2;
  const { x, y, z } = CAMERA_OFFSET;
  const tilt = Math.hypot(x, y, z) / y;
  const flat = Math.hypot(x, z);
  const fwd = { x: x / flat, z: z / flat }; // ground direction of screen-up
  const side = { x: fwd.z, z: fwd.x }; // ground direction of screen-right (axis-aligned bound)
  const reach = (across: number, up: number): number =>
    Math.max(across * Math.abs(side.x) + up * Math.abs(fwd.x), across * Math.abs(side.z) + up * Math.abs(fwd.z));
  return Math.max(reach(half, half * aspect * tilt), reach(half * aspect, half * tilt));
}

/** Extra ground past the play area: the Abyss view's reach plus 15% for the camera lagging the hole. */
export const GROUND_MARGIN = Math.ceil(viewReach(STAGES[STAGES.length - 1]!.radius) * 1.15);

/**
 * How many times further back than CAMERA_OFFSET the camera sits, along the same direction. An orthographic
 * picture does not change with distance, but the depth range around the view does: this keeps the screen
 * bottom (a tall prop's top, nearest) and the screen top (the pit floor, farthest) inside near and far.
 */
export const CAMERA_PULLBACK = 3;

/** Near and far planes of the pulled-back camera. */
export const CAMERA_NEAR = 1;
export const CAMERA_FAR = 300;

/**
 * The nearest and farthest depth from the camera, along its view axis, of anything that must stay on screen,
 * for a hole radius, the tallest prop height and the screen's long-over-short aspect (portrait: the long side
 * runs up the screen). Nearest is the tallest prop's top at the screen bottom; farthest is the pit floor
 * (RING_DEPTH below the ground) at the screen top. With D the camera distance and E the elevation:
 * nearest = D - hv cosE / sinE - tallest / sinE and farthest = D + hv cosE / sinE + RING_DEPTH / sinE,
 * where hv is the view's vertical half extent.
 */
export function viewDepthSpan(radius: number, tallest: number, aspect = MAX_ASPECT): { nearest: number; farthest: number } {
  const { x, y, z } = CAMERA_OFFSET;
  const length = Math.hypot(x, y, z);
  const sinE = y / length;
  const cosE = Math.hypot(x, z) / length;
  const hv = (viewUnitsForRadius(radius) * aspect) / 2;
  const distance = length * CAMERA_PULLBACK;
  return {
    nearest: distance - (hv * cosE) / sinE - tallest / sinE,
    farthest: distance + (hv * cosE) / sinE + RING_DEPTH / sinE,
  };
}
