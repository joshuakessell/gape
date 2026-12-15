import { describe, expect, it } from 'vitest';
import { SPAWN_CLEAR_RADIUS, mulberry32 } from '../layout.js';
import { type PropDef, circumscribedRadius } from '../manifest.js';
import { CITY_GAP, ZONE_MARGIN, footprintBox, insideRect, isAxisYaw, rectsOverlap, shrinkRect } from '../city/boxes.js';
import { generateCity } from '../city/generate.js';
import { placeRules } from '../city/place.js';
import { slotsFor } from '../city/slots.js';
import type { CityContent, CityModel, CityParams, PropRule, Rect, Zone } from '../city/types.js';

const PARAMS: CityParams = {
  blocks: 4,
  block: 22,
  sidewalk: 3,
  road: 6,
  lotsPerSide: 2,
  quadrantUses: ['lots', 'lots', 'park', 'plaza'],
  seed: 1337,
};

function def(over: Partial<PropDef> & Pick<PropDef, 'id' | 'shape' | 'footprintRadius' | 'height'>): PropDef {
  return { class: 'medium', points: 1, color: '#fff', spawnCount: 0, maxInstances: 0, ...over };
}

const LAMP = def({ id: 'lamp', shape: 'cylinder', footprintRadius: 0.25, height: 3.2 });
const strip = (w: number, h: number): Zone => ({
  id: 0,
  kind: 'sidewalk',
  rect: { x0: 0, z0: 0, x1: w, z1: h },
  block: 0,
  axis: w >= h ? 'x' : 'z',
  intersection: false,
});

describe('footprintBox', () => {
  const car = def({ id: 'car', shape: 'box', footprintRadius: 1.5, halfDepth: 0.75, height: 1.4 });

  it('is the box half sizes at yaw 0', () => {
    expect(footprintBox(car, { x: 10, z: 0 }, 0)).toEqual({ x0: 8.5, z0: -0.75, x1: 11.5, z1: 0.75 });
  });

  it('swaps the half sizes on an odd quarter turn', () => {
    const b = footprintBox(car, { x: 10, z: 0 }, Math.PI / 2);
    expect(b.x0).toBeCloseTo(9.25, 9);
    expect(b.x1).toBeCloseTo(10.75, 9);
    expect(b.z0).toBeCloseTo(-1.5, 9);
    expect(b.z1).toBeCloseTo(1.5, 9);
  });

  it('keeps the half sizes on a half turn', () => {
    const b = footprintBox(car, { x: 0, z: 0 }, Math.PI);
    expect(b.x1 - b.x0).toBeCloseTo(3, 9);
    expect(b.z1 - b.z0).toBeCloseTo(1.5, 9);
  });

  it('is a square of the circumscribed radius at a free yaw', () => {
    const b = footprintBox(car, { x: 0, z: 0 }, 0.3);
    expect(b.x1).toBeCloseTo(Math.hypot(1.5, 0.75), 9);
    expect(b.z0).toBeCloseTo(-Math.hypot(1.5, 0.75), 9);
  });

  it('is the radius square for a round shape at any yaw', () => {
    expect(footprintBox(LAMP, { x: 1, z: 1 }, 0.3)).toEqual({ x0: 0.75, z0: 0.75, x1: 1.25, z1: 1.25 });
  });

  it('knows which yaws are axis aligned', () => {
    expect(isAxisYaw(0)).toBe(true);
    expect(isAxisYaw(-Math.PI / 2)).toBe(true);
    expect(isAxisYaw(Math.PI)).toBe(true);
    expect(isAxisYaw(0.3)).toBe(false);
  });
});

describe('rect helpers', () => {
  const a: Rect = { x0: 0, z0: 0, x1: 1, z1: 1 };

  it('rectsOverlap honours the gap on both axes', () => {
    expect(rectsOverlap(a, { x0: 1.1, z0: 0, x1: 2, z1: 1 }, 0.2)).toBe(true);
    expect(rectsOverlap(a, { x0: 1.3, z0: 0, x1: 2, z1: 1 }, 0.2)).toBe(false);
    expect(rectsOverlap(a, { x0: 0, z0: 1.3, x1: 1, z1: 2 }, 0.2)).toBe(false);
    expect(rectsOverlap(a, { x0: 0.5, z0: 0.5, x1: 3, z1: 3 }, 0)).toBe(true);
  });

  it('insideRect is closed containment and shrinkRect pulls every edge in', () => {
    expect(insideRect(a, a)).toBe(true);
    expect(insideRect({ ...a, x1: 1.01 }, a)).toBe(false);
    expect(shrinkRect({ x0: 0, z0: 0, x1: 4, z1: 2 }, 0.5)).toEqual({ x0: 0.5, z0: 0.5, x1: 3.5, z1: 1.5 });
  });
});

describe('slotsFor line', () => {
  it('puts candidates on the centreline from half the spacing', () => {
    const pts = slotsFor(strip(22, 3), { kind: 'line', offset: 0, spacing: 12 });
    expect(pts).toEqual([{ x: 6, z: 1.5 }, { x: 18, z: 1.5 }]);
  });

  it('gives one candidate on a 16-long strip', () => {
    expect(slotsFor(strip(16, 3), { kind: 'line', offset: 0, spacing: 12 })).toHaveLength(1);
  });

  it('doubles the candidates on two lines for an offset, and honours start', () => {
    const pts = slotsFor(strip(20, 6), { kind: 'line', offset: 2, spacing: 12, start: 9 });
    expect(pts).toEqual([{ x: 9, z: 1 }, { x: 9, z: 5 }]);
  });

  it('runs along z for a zone whose long axis is z', () => {
    const pts = slotsFor(strip(3, 22), { kind: 'line', offset: 0, spacing: 12 });
    expect(pts).toEqual([{ x: 1.5, z: 6 }, { x: 1.5, z: 18 }]);
  });
});

function lampContent(over: Partial<PropRule> = {}): CityContent {
  const rule: PropRule = { defId: 'lamp', zone: 'sidewalk', pattern: { kind: 'line', offset: 0, spacing: 12 }, ...over };
  return { manifest: { props: [LAMP] }, rules: [rule] };
}

function zoneOf(city: CityModel, id: number): Zone {
  return city.zones[id]!;
}

describe('placeRules with one sidewalk line rule', () => {
  const city = generateCity(PARAMS, lampContent());

  it('places lamps, each inside its sidewalk zone shrunk by the margin', () => {
    expect(city.props.length).toBeGreaterThan(50);
    for (const p of city.props) {
      const z = zoneOf(city, p.zoneId);
      expect(z.kind).toBe('sidewalk');
      expect(p.defId).toBe('lamp');
      expect(insideRect(footprintBox(LAMP, p.pos, p.rotationY), shrinkRect(z.rect, ZONE_MARGIN))).toBe(true);
    }
  });

  it('keeps every pair at least the gap apart and the start point clear', () => {
    const boxes = city.props.map((p) => footprintBox(LAMP, p.pos, p.rotationY));
    boxes.forEach((a, i) => {
      for (let j = i + 1; j < boxes.length; j++) expect(rectsOverlap(a, boxes[j]!, CITY_GAP - 1e-6)).toBe(false);
    });
    for (const p of city.props) expect(Math.hypot(p.pos.x, p.pos.z)).toBeGreaterThanOrEqual(SPAWN_CLEAR_RADIUS + circumscribedRadius(LAMP));
  });

  it('numbers uids from 0 and gives the same props every time', () => {
    expect(city.props.map((p) => p.uid)).toEqual(city.props.map((_, i) => i));
    expect(generateCity(PARAMS, lampContent()).props).toEqual(city.props);
  });

  it('leaves props empty without content', () => {
    expect(generateCity(PARAMS).props).toEqual([]);
  });
});

describe('placeRules validation', () => {
  const zones = generateCity(PARAMS).zones;
  const run = (c: CityContent): unknown => placeRules(zones, c, mulberry32(1));

  it('throws for an unknown archetype', () => {
    expect(() => run(lampContent({ defId: 'ghost' }))).toThrow(/rule 0.*ghost/);
  });

  it('throws for a chance outside 0 to 1', () => {
    expect(() => run(lampContent({ chance: 1.5 }))).toThrow(/rule 0.*chance/);
    expect(() => run(lampContent({ chance: -0.1 }))).toThrow(/chance/);
    expect(() => run(lampContent({ chance: Number.NaN }))).toThrow(/chance/);
  });

  it('throws for a non-positive spacing and a bad line offset or start', () => {
    expect(() => run(lampContent({ pattern: { kind: 'line', offset: 0, spacing: 0 } }))).toThrow(/spacing/);
    expect(() => run(lampContent({ pattern: { kind: 'line', offset: -1, spacing: 5 } }))).toThrow(/offset/);
    expect(() => run(lampContent({ pattern: { kind: 'line', offset: 0, spacing: 5, start: -1 } }))).toThrow(/start/);
  });
});
