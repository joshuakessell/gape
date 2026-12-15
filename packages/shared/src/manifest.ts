/** Primitive render shape for a Phase 1 prop (real GLB assets swap in later). */
export type PropShape = 'box' | 'cylinder' | 'cone';

/** Size class; gates which props a given hole tier can swallow. */
export type PropClass = 'small' | 'medium' | 'large' | 'huge';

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
  /** How many to scatter in the world for Phase 1. */
  spawnCount: number;
  /** Upper bound on live instances (sizes the InstancedMesh buffer). */
  maxInstances: number;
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
