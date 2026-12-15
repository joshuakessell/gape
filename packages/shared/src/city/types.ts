import type { Bounds } from '../movement.js';

/** What a zone of the ground is. */
export type ZoneKind = 'road' | 'sidewalk' | 'lot' | 'park' | 'plaza';

/** An axis-aligned rectangle on the ground; half-open, so a point on x1 or z1 belongs to the next rect. */
export interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

/** One rectangle of the city ground. The zones of a city tile the play area exactly. */
export interface Zone {
  /** Index of the zone in the city's zone list. */
  id: number;
  kind: ZoneKind;
  rect: Rect;
  /** Block index (row z times blocks plus column x), or -1 for roads. */
  block: number;
  /** The long side of the rectangle; 'x' for squares. */
  axis: 'x' | 'z';
  /** True only for road squares where two roads cross. */
  intersection: boolean;
}

/** What fills the inside of a block, past its sidewalk ring. */
export type BlockUse = 'lots' | 'park' | 'plaza';

/** Everything the generator needs; the same params always give the same city. */
export interface CityParams {
  /** Blocks per side; even, so the central road crosses the origin. */
  blocks: number;
  /** Side of one block including its sidewalk ring. */
  block: number;
  /** Width of the sidewalk ring. */
  sidewalk: number;
  /** Width of every road, including the outer ring road. */
  road: number;
  /** Lots per side of a lot block's interior. */
  lotsPerSide: number;
  /** The four uses every 2 x 2-block quadrant gets, in any order (the seed shuffles them). */
  quadrantUses: readonly BlockUse[];
  seed: number;
}

/** A generated city. */
export interface CityModel {
  params: CityParams;
  /** Play area half extents, centred on the origin. */
  bounds: Bounds;
  zones: Zone[];
  /** One use per block, indexed like Zone.block. */
  uses: BlockUse[];
}
