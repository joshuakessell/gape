import { describe, expect, it } from 'vitest';
import { generateCity } from '@gape/shared';
import { CITY, CITY_PARAMS, PROP_RULES } from '../content/city';
import { MANIFEST } from '../content/manifest';

describe('CITY props (lamp rule)', () => {
  it('has props', () => {
    expect(CITY.props.length).toBeGreaterThan(0);
  });

  it('puts every prop on a sidewalk zone, and it is a lamp', () => {
    for (const p of CITY.props) {
      expect(p.defId).toBe('lamp');
      expect(CITY.zones[p.zoneId]!.kind).toBe('sidewalk');
    }
  });

  it('is the same every time', () => {
    const again = generateCity(CITY_PARAMS, { manifest: MANIFEST, rules: PROP_RULES });
    expect(again.props).toEqual(CITY.props);
  });
});
