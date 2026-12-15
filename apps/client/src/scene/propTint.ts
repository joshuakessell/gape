import type { PropDef } from '@gape/shared';

/** The body colour of a placed prop: its archetype's tint at the variant (wrapped by the tint count), or null when it has none. */
export function tintFor(def: PropDef, variant: number): string | null {
  const tints = def.tints;
  if (!tints || tints.length === 0) return null;
  return tints[variant % tints.length]!;
}
