// Fixed iso camera offset from the hole, used by the camera rig and by the
// touch-stick mapping so steering always matches the view. Kept free of
// three.js imports so node tests can load it.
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
