// Fixed iso camera offset from the hole, used by the camera rig and by the
// touch-stick mapping so steering always matches the view. Kept free of
// three.js imports so node tests can load it.
export const CAMERA_OFFSET = { x: 18, y: 26, z: 18 } as const;

/** World units visible across the short side of the screen, in either orientation. */
export const VIEW_UNITS_SHORT_SIDE = 18;

/** Orthographic zoom for a canvas size; 1 until the canvas has a real size. */
export function zoomForViewport(width: number, height: number): number {
  const short = Math.min(width, height);
  if (!Number.isFinite(short) || short <= 0) return 1;
  return short / VIEW_UNITS_SHORT_SIDE;
}
