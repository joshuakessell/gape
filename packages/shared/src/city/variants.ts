import type { ContentManifest, PropDef } from '../manifest.js';
import type { ChunkedProp, CityProp } from './types.js';

/**
 * Number of variants a prop of this archetype draws from: floor(`variants`) when it is a finite number of
 * at least 1, otherwise its tint count (0 without tints).
 */
export function variantRange(def: PropDef): number {
  const v = def.variants;
  if (v !== undefined && Number.isFinite(v) && v >= 1) return Math.floor(v);
  return def.tints?.length ?? 0;
}

/**
 * Give every prop its variant from its own seeded stream, in uid order: one draw per prop whether or not
 * its archetype has a range, so the sequence never depends on which archetypes have variants and the
 * placement stream (and every position) is untouched. A prop without a range gets variant 0.
 */
export function assignVariants(props: readonly ChunkedProp[], manifest: ContentManifest, rng: () => number): CityProp[] {
  const ranges = new Map(manifest.props.map((d) => [d.id, variantRange(d)]));
  return props.map((p) => ({ ...p, variant: Math.floor(rng() * ranges.get(p.defId)!) }));
}
