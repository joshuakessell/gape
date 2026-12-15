import { describe, expect, it } from 'vitest';
import { CITY } from '../content/city';
import { MANIFEST } from '../content/manifest';
import { tintFor } from '../scene/propTint';

const defOf = (id: string) => MANIFEST.props.find((d) => d.id === id)!;

describe('tintFor', () => {
  it('returns the tint at the variant, wrapping by the tint count', () => {
    const building = defOf('building');
    const n = building.tints!.length;
    expect(n).toBeGreaterThanOrEqual(2);
    building.tints!.forEach((t, i) => expect(tintFor(building, i)).toBe(t));
    expect(tintFor(building, n + 1)).toBe(building.tints![1]);
  });

  it('returns null for an archetype without tints', () => {
    expect(tintFor(defOf('pebble'), 0)).toBeNull();
    expect(tintFor(defOf('lamp'), 3)).toBeNull();
  });

  it('tints buildings, towers and cars', () => {
    for (const id of ['building', 'tower', 'car']) expect(defOf(id).tints?.length, id).toBeGreaterThanOrEqual(2);
  });
});

describe('the city variants', () => {
  it('keeps every variant inside its archetype variant count and tints it by variant mod tints', () => {
    for (const p of CITY.props) {
      const def = defOf(p.defId);
      expect(p.variant).toBeLessThan(def.variants ?? 1);
      const tints = def.tints;
      if (tints) expect(tintFor(def, p.variant)).toBe(tints[p.variant % tints.length]);
    }
  });

  it('gives the buildings at least two different variants', () => {
    const variants = new Set(CITY.props.filter((p) => p.defId === 'building').map((p) => p.variant));
    expect(variants.size).toBeGreaterThanOrEqual(2);
  });

  it('keeps white body parts on every tinted archetype so the tint shows exactly', () => {
    for (const d of MANIFEST.props.filter((x) => x.tints)) {
      expect(d.parts?.[0]?.color, d.id).toBe('#ffffff');
    }
  });
});
