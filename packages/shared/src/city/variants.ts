import type { ContentManifest } from '../manifest.js';
import type { ChunkedProp, CityProp } from './types.js';

/**
 * Give every prop its tint choice from its own seeded stream, in uid order: one draw per prop whether or
 * not its archetype has tints, so the sequence never depends on which archetypes are tinted and the
 * placement stream (and every position) is untouched. A prop without tints gets variant 0.
 */
export function assignVariants(props: readonly ChunkedProp[], manifest: ContentManifest, rng: () => number): CityProp[] {
  const counts = new Map(manifest.props.map((d) => [d.id, d.tints?.length ?? 0]));
  return props.map((p) => ({ ...p, variant: Math.floor(rng() * counts.get(p.defId)!) }));
}
