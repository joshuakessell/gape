import { describe, expect, it } from 'vitest';
import { type PropDef, footprintBox, insideRect, isAxisYaw } from '@gape/shared';
import { CITY, CITY_PARAMS, PROP_RULES } from '../content/city';
import { MANIFEST } from '../content/manifest';

const DEFS = new Map<string, PropDef>(MANIFEST.props.map((d) => [d.id, d]));

describe('the shipped city: props sit where they belong', () => {
  it('keeps every footprint fully inside its own zone rectangle', () => {
    const bad = CITY.props.filter((p) => {
      const box = footprintBox(DEFS.get(p.defId)!, p.pos, p.rotationY);
      return !insideRect(box, CITY.zones[p.zoneId]!.rect);
    });
    expect(bad.map((p) => `${p.uid}:${p.defId}`)).toEqual([]);
  });

  it('keeps cars and buses off intersections and lined up with the road', () => {
    const vehicles = CITY.props.filter((p) => p.defId === 'car' || p.defId === 'bus');
    expect(vehicles.length).toBeGreaterThan(0);
    for (const p of vehicles) {
      expect(CITY.zones[p.zoneId]!.kind).toBe('road');
      expect(CITY.zones[p.zoneId]!.intersection).toBe(false);
      expect(isAxisYaw(p.rotationY)).toBe(true);
    }
  });

  it('puts no building or tower footprint over a non-lot zone', () => {
    const big = CITY.props.filter((p) => p.defId === 'building' || p.defId === 'tower');
    expect(big.length).toBeGreaterThan(0);
    for (const p of big) expect(CITY.zones[p.zoneId]!.kind).toBe('lot');
  });

  it('is identical across fresh generations and differs for another seed', async () => {
    const { generateCity } = await import('@gape/shared');
    const again = generateCity(CITY_PARAMS, { manifest: MANIFEST, rules: PROP_RULES });
    expect(again.props).toEqual(CITY.props);
    const other = generateCity({ ...CITY_PARAMS, seed: CITY_PARAMS.seed + 1 }, { manifest: MANIFEST, rules: PROP_RULES });
    expect(other.props).not.toEqual(CITY.props);
  });
});
