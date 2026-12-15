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
