import { type PropDef, hullHalfDepth } from './manifest.js';

/** Width (x), height (y) and depth (z) of a box. */
export interface BoxSize {
  w: number;
  h: number;
  d: number;
}

/** How a model is fitted to its hull: `contain` stays inside the whole box, `height` matches the hull height only. */
export type FitMode = 'contain' | 'height';

/** True for a known fit mode; anything else (a typo, a missing value) is rejected. */
export function isFitMode(value: unknown): value is FitMode {
  return value === 'contain' || value === 'height';
}

/** The archetype's primitive bounding box: 2 x footprint radius wide, its height tall, 2 x hull half depth deep. */
export function hullSize(def: PropDef): BoxSize {
  return { w: 2 * def.footprintRadius, h: def.height, d: 2 * hullHalfDepth(def) };
}

function usable(n: number): boolean {
  return Number.isFinite(n) && n > 0;
}

function usableBox(b: BoxSize): boolean {
  return usable(b.w) && usable(b.h) && usable(b.d);
}

/**
 * Uniform scale that fits a model into a hull, never stretching. `contain` is the smallest of the three
 * axis ratios (UI-SPEC Fit and silhouette); `height` matches the hull height only, so a slender prop may
 * overhang sideways in the air (the documented exception). A zero, negative or non-finite size gives 0,
 * so a broken model draws nothing instead of filling the screen.
 */
export function fitScale(model: BoxSize, hull: BoxSize, mode: FitMode): number {
  if (!usableBox(model) || !usableBox(hull)) return 0;
  if (mode === 'height') return hull.h / model.h;
  return Math.min(hull.w / model.w, hull.h / model.h, hull.d / model.d);
}

/**
 * Loosest axis of a fitted model: the minimum over x, y and z of fitted size over hull size, so a loose
 * fit is visible. 1 on the binding axis for `contain`; for `height` it may exceed 1 sideways but is still
 * the minimum. 0 for any degenerate size.
 */
export function fillRatio(model: BoxSize, hull: BoxSize, mode: FitMode): number {
  const s = fitScale(model, hull, mode);
  if (s === 0) return 0;
  return Math.min((s * model.w) / hull.w, (s * model.h) / hull.h, (s * model.d) / hull.d);
}
