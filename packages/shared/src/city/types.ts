import type { PlacedProp } from '../layout.js';
import type { ContentManifest } from '../manifest.js';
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

/**
 * Where candidate positions come from inside one zone. `line` runs along the zone's long axis on its
 * centreline (offset 0) or on two lines at plus and minus the offset; `scatter` draws uniform positions
 * from a density per unit area; `grid` is a regular lattice; `fill` is the zone centre.
 */
export type SlotPattern =
  | { kind: 'line'; offset: number; spacing: number; start?: number }
  | { kind: 'scatter'; perArea: number }
  | { kind: 'grid'; spacing: number }
  | { kind: 'fill' };

/** One placement rule: put this archetype into every zone of this kind, by this pattern. */
export interface PropRule {
  defId: string;
  zone: ZoneKind;
  pattern: SlotPattern;
  /** Chance each candidate is kept, 0 to 1; defaults to 1. */
  chance?: number;
  /** `axis` lines the prop up with its zone (a car along its road); `free` turns it any way. Defaults to free. */
  yaw?: 'axis' | 'free';
  /** Road rules only: also run on the squares where two roads cross. */
  intersections?: boolean;
}

/** The authored content the generator places: the archetypes and the rules, in placement order. */
export interface CityContent {
  manifest: ContentManifest;
  rules: readonly PropRule[];
}

/** A placed prop and the zone it sits in. */
export interface ZonedProp extends PlacedProp {
  zoneId: number;
}

/** A placed prop and the chunk its centre is in; uids run contiguously per chunk and equal the index. */
export interface ChunkedProp extends ZonedProp {
  chunk: number;
}

/**
 * A chunked prop and its seeded variant, in [0, variantRange): the tint index is variant mod tints and the
 * model index is floor(variant / max(1, tints)) mod models (0 when the archetype has neither).
 */
export interface CityProp extends ChunkedProp {
  variant: number;
}

/**
 * One cell of the half-block chunk grid: its rectangle, the contiguous uid range of its props
 * (`first`, `count`; an empty chunk has count 0) and the tallest prop height in it (0 when empty).
 */
export interface Chunk {
  index: number;
  rect: Rect;
  first: number;
  count: number;
  top: number;
}

/** A generated city. */
export interface CityModel {
  params: CityParams;
  /** Play area half extents, centred on the origin. */
  bounds: Bounds;
  zones: Zone[];
  /** One use per block, indexed like Zone.block. */
  uses: BlockUse[];
  /** Every placed prop, sorted by chunk; empty when the city was generated without content. */
  props: CityProp[];
  /** The chunk grid in index order (column plus per side times row), empty chunks included. */
  chunks: Chunk[];
}
