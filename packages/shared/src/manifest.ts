/** Primitive render shape for a Phase 1 prop (real GLB assets swap in later). */
export type PropShape = 'box' | 'cylinder' | 'cone';

/** Size class; gates which props a given hole tier can swallow. A tower is the top class: only the last stage takes it. */
export type PropClass = 'small' | 'medium' | 'large' | 'huge' | 'tower';

/** A position relative to the prop's hull centre, which is the body origin. */
export interface PartOffset {
  x: number;
  y: number;
  z: number;
}

/**
 * One primitive piece of a multi-part prop, axis-aligned in the prop's local frame.
 * For a cylinder or cone `halfX` is the radius.
 */
export interface PropPart {
  shape: PropShape;
  halfX: number;
  /** Half length along local z for a box; defaults to `halfX`. */
  halfZ?: number;
  height: number;
  offset: PartOffset;
  color: string;
  /** False for a visual-only part (it gets no collider); defaults to true. */
  collider?: boolean;
}

/** One prop archetype: how it looks, how big its ground footprint is, its worth. */
export interface PropDef {
  id: string;
  shape: PropShape;
  class: PropClass;
  /** Radius of the ground footprint — the circle that must fit inside the hole. */
  footprintRadius: number;
  /** Box hulls: half length along local z; defaults to `footprintRadius` (a square). */
  halfDepth?: number;
  height: number;
  points: number;
  color: string;
  /**
   * Up to three primitive parts that make up the prop. The hull (shape, footprint radius, half depth,
   * height) must enclose every part and decides every gating rule; parts only decide look and colliders.
   */
  parts?: PropPart[];
  /**
   * Body colours a placed prop of this archetype may take, chosen per prop by its seeded variant (instance
   * colour times part colour, so white parts show the tint and darker parts a darker shade). Absent: no tint.
   */
  tints?: string[];
  /**
   * How many seeded variants a placed prop of this archetype draws from; defaults to the tint count (0
   * without tints). The client sets tints times models so one draw picks both: the tint index is
   * variant mod tints and the model index is floor(variant / tints) mod models.
   */
  variants?: number;
}

/** The full set of prop archetypes available to a map. */
export interface ContentManifest {
  props: PropDef[];
}

/** Half length of the hull along local z: `halfDepth` for a box, the footprint radius for anything round. */
export function hullHalfDepth(def: PropDef): number {
  return def.shape === 'box' ? (def.halfDepth ?? def.footprintRadius) : def.footprintRadius;
}

/**
 * Circumscribed ground radius of the hull, so no rotation can make two hulls overlap:
 * the diagonal for a box, the footprint radius otherwise.
 */
export function circumscribedRadius(def: PropDef): number {
  if (def.shape !== 'box') return def.footprintRadius;
  const depth = hullHalfDepth(def);
  return depth === def.footprintRadius ? def.footprintRadius * Math.SQRT2 : Math.hypot(def.footprintRadius, depth);
}

/** The prop's parts, or one part equal to the hull at offset 0 (in the def's colour) when it has none. */
export function partsOf(def: PropDef): PropPart[] {
  if (def.parts && def.parts.length > 0) return def.parts;
  return [
    {
      shape: def.shape,
      halfX: def.footprintRadius,
      halfZ: hullHalfDepth(def),
      height: def.height,
      offset: { x: 0, y: 0, z: 0 },
      color: def.color,
    },
  ];
}

/** Most parts a prop may have. */
export const MAX_PARTS = 3;

const EPS = 1e-9;

function partHalfZ(p: PropPart): number {
  return p.shape === 'box' ? (p.halfZ ?? p.halfX) : p.halfX;
}

function isSized(p: PropPart): boolean {
  const sizes = [p.halfX, partHalfZ(p), p.height];
  return sizes.every((n) => Number.isFinite(n) && n > 0) && [p.offset.x, p.offset.y, p.offset.z].every(Number.isFinite);
}

function insideFootprint(def: PropDef, p: PropPart): boolean {
  if (def.shape === 'box') {
    const inX = Math.abs(p.offset.x) + p.halfX <= def.footprintRadius + EPS;
    return inX && Math.abs(p.offset.z) + partHalfZ(p) <= hullHalfDepth(def) + EPS;
  }
  const reach = p.shape === 'box' ? Math.hypot(p.halfX, partHalfZ(p)) : p.halfX;
  return Math.hypot(p.offset.x, p.offset.z) + reach <= def.footprintRadius + EPS;
}

function insideHeight(def: PropDef, p: PropPart): boolean {
  const half = def.height / 2;
  return p.offset.y - p.height / 2 >= -half - EPS && p.offset.y + p.height / 2 <= half + EPS;
}

function reachesBottom(def: PropDef, p: PropPart): boolean {
  return Math.abs(p.offset.y - p.height / 2 + def.height / 2) <= EPS;
}

/**
 * True when the hull encloses every part: sizes are finite and positive, no part sticks out sideways
 * or above the top, at least one collider part touches the hull bottom (so the prop cannot float),
 * there are at most MAX_PARTS parts and at least one is a collider. Gating reads the hull and
 * collisions read the parts, so a prop failing this could fall through the ground and score.
 */
export function hullEncloses(def: PropDef): boolean {
  const parts = partsOf(def);
  const colliders = parts.filter((p) => p.collider !== false);
  if (parts.length > MAX_PARTS || colliders.length === 0 || !parts.every(isSized)) return false;
  const inside = parts.every((p) => insideFootprint(def, p) && insideHeight(def, p));
  return inside && colliders.some((p) => reachesBottom(def, p));
}
