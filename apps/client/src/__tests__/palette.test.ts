import { describe, expect, it } from 'vitest';
import { HOLE_COLOR, RIM_COLOR } from '../scene/holeShader';
import { MARK_COLORS, OUTSIDE_COLOR, ZONE_COLORS, contrastRatio } from '../scene/palette';

describe('contrastRatio', () => {
  it('is 21 for black on white and symmetric', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 2);
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 2);
    expect(contrastRatio('#3a3f4b', RIM_COLOR)).toBe(contrastRatio(RIM_COLOR, '#3a3f4b'));
  });

  it('is 1 for the same colour', () => {
    expect(contrastRatio('#c9c4b8', '#c9c4b8')).toBeCloseTo(1, 5);
  });
});

describe('ground palette against the hole rim', () => {
  const colours = {
    ...ZONE_COLORS,
    ...Object.fromEntries(Object.entries(MARK_COLORS).map(([k, v]) => [`mark-${k}`, v])),
    outside: OUTSIDE_COLOR,
  };

  for (const [name, hex] of Object.entries(colours)) {
    it(`keeps ${name} at contrast 3 or more against the rim colour or the outline colour`, () => {
      const best = Math.max(contrastRatio(hex, RIM_COLOR), contrastRatio(hex, HOLE_COLOR));
      expect(best).toBeGreaterThanOrEqual(3);
    });
  }
});

describe('the mid-tone lot', () => {
  it('keeps both the cream rim and the dark outline at 3:1, so the rim never fades over it', () => {
    expect(contrastRatio(ZONE_COLORS.lot, RIM_COLOR)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(ZONE_COLORS.lot, HOLE_COLOR)).toBeGreaterThanOrEqual(3);
  });
});

describe('outside the map', () => {
  const channels = (hex: string): [number, number, number] => {
    const n = Number.parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };

  it('is blue-dominant, so it cannot be mistaken for park grass or concrete', () => {
    const [r, g, b] = channels(OUTSIDE_COLOR);
    expect(b).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(r);
    expect(b - r).toBeGreaterThanOrEqual(40);
  });

  it('is never close to a zone colour by channel distance', () => {
    const out = channels(OUTSIDE_COLOR);
    for (const [kind, hex] of Object.entries(ZONE_COLORS)) {
      const [r, g, b] = channels(hex);
      const dist = Math.hypot(r - out[0], g - out[1], b - out[2]);
      expect(dist, kind).toBeGreaterThanOrEqual(40);
    }
  });
});
