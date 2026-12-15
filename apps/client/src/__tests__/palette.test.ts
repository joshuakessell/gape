import { describe, expect, it } from 'vitest';
import { HOLE_COLOR, RIM_COLOR } from '../scene/holeShader';
import { MARK_COLORS, OUTSIDE_COLOR, RIVAL_RIM_COLORS, ZONE_COLORS, contrastRatio } from '../scene/palette';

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

// CIE76 delta-E between two sRGB hex colours (D65), computed here because only tests need it.
function lab(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  const lin = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const [r, g, b] = lin;
  const xyz = [
    (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047,
    0.2126729 * r + 0.7151522 * g + 0.072175 * b,
    (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883,
  ];
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const [fx, fy, fz] = xyz.map(f) as [number, number, number];
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function deltaE(a: string, b: string): number {
  const [la, lb] = [lab(a), lab(b)];
  return Math.hypot(la[0] - lb[0], la[1] - lb[1], la[2] - lb[2]);
}

describe('rival rim colours (UI-SPEC rules)', () => {
  const ground = [...Object.values(ZONE_COLORS), OUTSIDE_COLOR, ...Object.values(MARK_COLORS)];
  const pairs = [RIM_COLOR, ...RIVAL_RIM_COLORS].flatMap((a, i, all) => all.slice(i + 1).map((b) => [a, b] as const));

  it('has one rim for each of the seven rivals', () => {
    expect(RIVAL_RIM_COLORS).toHaveLength(7);
    expect(ground).toHaveLength(9);
  });

  it('rule 1: the rim or the dark outline reaches 3:1 on every ground colour', () => {
    for (const rim of RIVAL_RIM_COLORS) {
      for (const g of ground) {
        expect(Math.max(contrastRatio(g, rim), contrastRatio(g, HOLE_COLOR)), `${rim} on ${g}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('rule 2: every rim is at least 4.5:1 against the hole colour', () => {
    for (const rim of RIVAL_RIM_COLORS) expect(contrastRatio(rim, HOLE_COLOR), rim).toBeGreaterThanOrEqual(4.5);
  });

  it('rule 3: every pair of rims, and the cream player rim, differ by delta-E 30 or more', () => {
    for (const [a, b] of pairs) expect(deltaE(a, b), `${a} vs ${b}`).toBeGreaterThanOrEqual(30);
  });

  it('rule 4: every rim differs from every ground colour by delta-E 40 or more', () => {
    for (const rim of RIVAL_RIM_COLORS) {
      for (const g of ground) expect(deltaE(rim, g), `${rim} vs ${g}`).toBeGreaterThanOrEqual(40);
    }
  });

  it('rule 5: no rim is within delta-E 30 of white', () => {
    for (const rim of RIVAL_RIM_COLORS) expect(deltaE(rim, '#ffffff'), rim).toBeGreaterThanOrEqual(30);
  });

  it('rule 6: every rim reaches 3.85:1 against the chip fill (UI-SPEC rounds the lowest, 3.889, to 3.9)', () => {
    for (const rim of RIVAL_RIM_COLORS) expect(contrastRatio(rim, '#2B3350'), rim).toBeGreaterThanOrEqual(3.85);
  });
});
