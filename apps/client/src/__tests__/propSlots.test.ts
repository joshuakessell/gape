import { generateCity, variantRange } from '@gape/shared';
import { describe, expect, it } from 'vitest';
import { CITY, CITY_PARAMS, PROP_RULES } from '../content/city';
import { MANIFEST } from '../content/manifest';
import { modelIndexFor, modelsFor, variantCount } from '../content/models';
import { SLOTS, slotModelIds } from '../models/slots';

const defOf = (id: string) => MANIFEST.props.find((d) => d.id === id)!;

describe('modelIndexFor', () => {
  it('spreads a tinted archetype: four tints per model, wrapping after the last model', () => {
    const car = defOf('car');
    expect(car.tints).toHaveLength(4);
    expect(modelsFor('car')).toHaveLength(6);
    for (const v of [0, 1, 2, 3]) expect(modelIndexFor(car, v)).toBe(0);
    expect(modelIndexFor(car, 4)).toBe(1);
    expect(modelIndexFor(car, 23)).toBe(5);
    expect(modelIndexFor(car, 24)).toBe(0);
  });

  it('gives an untinted archetype one variant per model', () => {
    expect(modelsFor('lamp')).toHaveLength(2);
    expect([0, 1, 2].map((v) => modelIndexFor(defOf('lamp'), v))).toEqual([0, 1, 0]);
  });

  it('is 0 for an archetype with no models', () => {
    const bare = { ...defOf('pebble'), id: 'no-such-archetype' };
    expect(modelIndexFor(bare, 5)).toBe(0);
    expect(variantCount(bare)).toBe(1);
  });
});

describe('manifest variants', () => {
  it('is tints times models for every archetype, and that is the range the city draws from', () => {
    for (const def of MANIFEST.props) {
      expect(def.variants, def.id).toBe(Math.max(1, def.tints?.length ?? 0) * Math.max(1, modelsFor(def.id).length));
      expect(variantRange(def), def.id).toBe(def.variants);
    }
  });
});

describe('prop slots', () => {
  it('puts every placed prop in exactly one slot, the one for its seeded variant', () => {
    const seen = new Map<number, string>();
    for (const slot of SLOTS) {
      for (const p of slot.props) {
        expect(seen.has(p.uid), `uid ${p.uid} twice`).toBe(false);
        seen.set(p.uid, slot.key);
        const want = modelsFor(p.defId)[modelIndexFor(slot.def, p.variant)]?.id ?? null;
        expect(slot.modelId, `uid ${p.uid}`).toBe(want);
      }
    }
    expect(seen.size).toBe(CITY.props.length);
  });

  it('shows an archetype with plenty of props in at least two of its models', () => {
    for (const def of MANIFEST.props) {
      const models = modelsFor(def.id).length;
      const mine = SLOTS.filter((s) => s.def.id === def.id);
      const placed = mine.reduce((n, s) => n + s.props.length, 0);
      if (models < 2 || placed < 3 * models) continue;
      expect(mine.filter((s) => s.props.length > 0).length, def.id).toBeGreaterThanOrEqual(2);
    }
  });

  it('keeps slot keys unique and the slot count inside the 70 budget', () => {
    expect(new Set(SLOTS.map((s) => s.key)).size).toBe(SLOTS.length);
    expect(SLOTS.length).toBeLessThanOrEqual(70);
  });

  it('lists every distinct slot model once', () => {
    const ids = slotModelIds();
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(17);
  });
});

describe('moving no prop', () => {
  it('keeps every prop at its seeded position, yaw, zone and chunk when variants widen', () => {
    const plain = { props: MANIFEST.props.map((def) => ({ ...def, variants: undefined })) };
    const before = generateCity(CITY_PARAMS, { manifest: plain, rules: PROP_RULES });
    const key = (p: (typeof CITY.props)[number]) => [p.uid, p.defId, p.pos.x, p.pos.z, p.rotationY, p.zoneId, p.chunk];
    expect(CITY.props.map(key)).toEqual(before.props.map(key));
  });
});
