import { type PropDef, circumscribedRadius, hullHalfDepth } from '../manifest.js';
import type { Vec2 } from '../vec2.js';
import type { Rect } from './types.js';

/** Minimum empty space between two placed props, so neighbouring sleeping bodies never touch. */
export const CITY_GAP = 0.2;
/** How far inside its zone a prop's footprint must stay, so props in different zones keep the gap too. */
export const ZONE_MARGIN = 0.1;

const QUARTER = Math.PI / 2;

/** True when the yaw is a multiple of a quarter turn, so a box footprint stays an exact rectangle. */
export function isAxisYaw(yaw: number): boolean {
  return Math.abs(yaw / QUARTER - Math.round(yaw / QUARTER)) * QUARTER < 1e-9;
}

function halfSizes(def: PropDef, yaw: number): { hx: number; hz: number } {
  if (def.shape !== 'box') return { hx: def.footprintRadius, hz: def.footprintRadius };
  if (!isAxisYaw(yaw)) {
    const r = circumscribedRadius(def);
    return { hx: r, hz: r };
  }
  const odd = Math.abs(Math.round(yaw / QUARTER)) % 2 === 1;
  const [hx, hz] = [def.footprintRadius, hullHalfDepth(def)];
  return odd ? { hx: hz, hz: hx } : { hx, hz };
}

/**
 * The ground rectangle a prop covers: its radius for a round shape, the exact box at an axis yaw
 * (half sizes swapped on odd quarter turns) and a square of the circumscribed radius at any other yaw.
 * This is not the disc footprint of footprint.ts, which stays the hole-fit rule.
 */
export function footprintBox(def: PropDef, pos: Vec2, yaw: number): Rect {
  const { hx, hz } = halfSizes(def, yaw);
  return { x0: pos.x - hx, z0: pos.z - hz, x1: pos.x + hx, z1: pos.z + hz };
}

/** True when `inner` lies inside `outer`, edges included. */
export function insideRect(inner: Rect, outer: Rect): boolean {
  return inner.x0 >= outer.x0 && inner.z0 >= outer.z0 && inner.x1 <= outer.x1 && inner.z1 <= outer.z1;
}

/** True when the boxes come closer than `gap` on both axes (touching or overlapping counts). */
export function rectsOverlap(a: Rect, b: Rect, gap: number): boolean {
  return a.x0 < b.x1 + gap && b.x0 < a.x1 + gap && a.z0 < b.z1 + gap && b.z0 < a.z1 + gap;
}

/** The rectangle pulled in by `by` on every side. */
export function shrinkRect(r: Rect, by: number): Rect {
  return { x0: r.x0 + by, z0: r.z0 + by, x1: r.x1 - by, z1: r.z1 - by };
}
