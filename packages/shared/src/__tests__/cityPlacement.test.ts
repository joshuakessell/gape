import { describe, expect, it } from 'vitest';
import { SPAWN_CLEAR_RADIUS, mulberry32 } from '../layout.js';
import { type PropDef, circumscribedRadius } from '../manifest.js';
import { CITY_GAP, ZONE_MARGIN, footprintBox, insideRect, isAxisYaw, rectsOverlap, shrinkRect } from '../city/boxes.js';
import { generateCity } from '../city/generate.js';
import { variantRange } from '../city/variants.js';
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
  return { class: 'medium', points: 1, color: '#fff', ...over };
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
    const pts = slotsFor(strip(22, 3), { kind: 'line', offset: 0, spacing: 12 }, mulberry32(1));
    expect(pts).toEqual([{ x: 6, z: 1.5 }, { x: 18, z: 1.5 }]);
  });

  it('gives one candidate on a 16-long strip', () => {
    expect(slotsFor(strip(16, 3), { kind: 'line', offset: 0, spacing: 12 }, mulberry32(1))).toHaveLength(1);
  });

  it('doubles the candidates on two lines for an offset, and honours start', () => {
    const pts = slotsFor(strip(20, 6), { kind: 'line', offset: 2, spacing: 12, start: 9 }, mulberry32(1));
    expect(pts).toEqual([{ x: 9, z: 1 }, { x: 9, z: 5 }]);
  });

  it('runs along z for a zone whose long axis is z', () => {
    const pts = slotsFor(strip(3, 22), { kind: 'line', offset: 0, spacing: 12 }, mulberry32(1));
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

const park = (w: number, h: number): Zone => ({ ...strip(w, h), kind: 'park' });

describe('slotsFor grid, fill and scatter', () => {
  it('grid starts half a spacing in from the low corner and fills the zone', () => {
    const pts = slotsFor(park(16, 16), { kind: 'grid', spacing: 4 }, mulberry32(1));
    expect(pts).toHaveLength(16);
    expect(pts[0]).toEqual({ x: 2, z: 2 });
    expect(pts[1]).toEqual({ x: 2, z: 6 });
    expect(pts[4]).toEqual({ x: 6, z: 2 });
  });

  it('fill is the zone centre', () => {
    expect(slotsFor(park(16, 8), { kind: 'fill' }, mulberry32(1))).toEqual([{ x: 8, z: 4 }]);
  });

  it('scatter gives floor(area times density plus a draw) candidates, all inside the zone', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const pts = slotsFor(park(16, 16), { kind: 'scatter', perArea: 0.05 }, mulberry32(seed));
      expect([12, 13]).toContain(pts.length);
      for (const p of pts) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThan(16);
        expect(p.z).toBeGreaterThanOrEqual(0);
        expect(p.z).toBeLessThan(16);
      }
    }
  });

  it('scatter with zero density gives nothing and is repeatable', () => {
    expect(slotsFor(park(16, 16), { kind: 'scatter', perArea: 0 }, () => 0.5)).toEqual([]);
    const a = slotsFor(park(16, 16), { kind: 'scatter', perArea: 0.05 }, mulberry32(7));
    expect(slotsFor(park(16, 16), { kind: 'scatter', perArea: 0.05 }, mulberry32(7))).toEqual(a);
  });
});

describe('placeRules validation of the other patterns', () => {
  const zones = generateCity(PARAMS).zones;
  const run = (pattern: PropRule['pattern']): unknown => placeRules(zones, lampContent({ pattern }), mulberry32(1));

  it('throws for a negative or non-finite density', () => {
    expect(() => run({ kind: 'scatter', perArea: -0.1 })).toThrow(/rule 0/);
    expect(() => run({ kind: 'scatter', perArea: Number.POSITIVE_INFINITY })).toThrow(/density/);
    expect(() => run({ kind: 'scatter', perArea: Number.NaN })).toThrow(/density/);
  });

  it('throws for a non-positive grid spacing and accepts fill', () => {
    expect(() => run({ kind: 'grid', spacing: 0 })).toThrow(/spacing/);
    expect(() => run({ kind: 'fill' })).not.toThrow();
  });
});

const ROUND = def({ id: 'round', shape: 'cylinder', footprintRadius: 0.4, height: 1 });
const SQUARE = def({ id: 'square', shape: 'box', footprintRadius: 1, height: 1.8 });
const CAR = def({ id: 'rect', shape: 'box', footprintRadius: 1.5, halfDepth: 0.75, height: 1.4 });

const SWEEP_RULES: PropRule[] = [
  { defId: 'rect', zone: 'road', pattern: { kind: 'line', offset: 2, spacing: 3.8 }, chance: 0.5, yaw: 'axis' },
  { defId: 'rect', zone: 'lot', pattern: { kind: 'fill' }, yaw: 'axis' },
  { defId: 'square', zone: 'plaza', pattern: { kind: 'scatter', perArea: 0.02 }, yaw: 'axis' },
  { defId: 'round', zone: 'park', pattern: { kind: 'grid', spacing: 4 }, chance: 0.5 },
  { defId: 'round', zone: 'plaza', pattern: { kind: 'scatter', perArea: 0.06 } },
  { defId: 'round', zone: 'sidewalk', pattern: { kind: 'line', offset: 0, spacing: 5 } },
  { defId: 'round', zone: 'road', pattern: { kind: 'scatter', perArea: 0.05 }, intersections: true },
];
const SWEEP: CityContent = { manifest: { props: [ROUND, SQUARE, CAR] }, rules: SWEEP_RULES };
const DEFS = new Map([ROUND, SQUARE, CAR].map((d) => [d.id, d]));

function allowedKinds(defId: string): Set<string> {
  return new Set(SWEEP_RULES.filter((r) => r.defId === defId).map((r) => r.zone));
}

describe('generator properties over seeds 1 to 20', () => {
  for (let seed = 1; seed <= 20; seed++) {
    it(`seed ${seed}: props sit in zones of their kind, clear of each other and the start`, () => {
      const city = generateCity({ ...PARAMS, seed }, SWEEP);
      expect(city.props.length).toBeGreaterThan(100);
      const boxes = city.props.map((p) => footprintBox(DEFS.get(p.defId)!, p.pos, p.rotationY));
      const bad: string[] = [];
      city.props.forEach((p, i) => {
        const z = zoneOf(city, p.zoneId);
        const d = DEFS.get(p.defId)!;
        if (!allowedKinds(p.defId).has(z.kind)) bad.push(`${p.uid} wrong zone kind ${z.kind}`);
        if (!insideRect(boxes[i]!, shrinkRect(z.rect, ZONE_MARGIN))) bad.push(`${p.uid} outside its zone`);
        if (Math.hypot(p.pos.x, p.pos.z) < SPAWN_CLEAR_RADIUS + circumscribedRadius(d)) bad.push(`${p.uid} near the start`);
        for (let j = i + 1; j < boxes.length; j++) {
          if (rectsOverlap(boxes[i]!, boxes[j]!, CITY_GAP - 1e-6)) bad.push(`${p.uid} and ${j} too close`);
        }
      });
      expect(bad).toEqual([]);
    });

    it(`seed ${seed}: axis-yaw props line up with their zone`, () => {
      const city = generateCity({ ...PARAMS, seed }, SWEEP);
      for (const p of city.props.filter((q) => q.defId !== 'round')) {
        expect(isAxisYaw(p.rotationY)).toBe(true);
        if (p.defId !== 'rect') continue;
        const odd = Math.abs(Math.round(p.rotationY / (Math.PI / 2))) % 2 === 1;
        expect(odd).toBe(zoneOf(city, p.zoneId).axis === 'z');
      }
    });
  }
});

describe('intersections flag', () => {
  const roadRule = (flag: boolean): CityContent => ({
    manifest: { props: [ROUND] },
    rules: [{ defId: 'round', zone: 'road', pattern: { kind: 'scatter', perArea: 0.05 }, intersections: flag }],
  });

  it('keeps a rule off intersections unless it asks', () => {
    const off = generateCity(PARAMS, roadRule(false));
    expect(off.props.length).toBeGreaterThan(20);
    expect(off.props.some((p) => zoneOf(off, p.zoneId).intersection)).toBe(false);
    const on = generateCity(PARAMS, roadRule(true));
    expect(on.props.some((p) => zoneOf(on, p.zoneId).intersection)).toBe(true);
  });
});

describe('prop variants', () => {
  const TINTED: CityContent = {
    ...SWEEP,
    manifest: {
      props: [ROUND, { ...SQUARE, tints: ['#111111', '#222222', '#333333'] }, { ...CAR, tints: ['#aa0000', '#00aa00'] }],
    },
  };
  const key = (p: { uid: number; defId: string; pos: { x: number; z: number }; rotationY: number; zoneId: number; chunk: number }) =>
    [p.uid, p.defId, p.pos.x, p.pos.z, p.rotationY, p.zoneId, p.chunk].join('|');

  it('gives every prop an integer variant inside its archetype tint count, 0 without tints', () => {
    const city = generateCity(PARAMS, TINTED);
    const counts = new Map(TINTED.manifest.props.map((d) => [d.id, d.tints?.length ?? 0]));
    for (const p of city.props) {
      expect(Number.isInteger(p.variant)).toBe(true);
      expect(p.variant).toBeGreaterThanOrEqual(0);
      expect(p.variant).toBeLessThan(Math.max(1, counts.get(p.defId)!));
    }
    expect(new Set(city.props.filter((p) => p.defId === 'rect').map((p) => p.variant)).size).toBe(2);
  });

  it('is the same every run', () => {
    expect(generateCity(PARAMS, TINTED)).toEqual(generateCity(PARAMS, TINTED));
  });

  it('never moves a prop when tints change or go away', () => {
    const tinted = generateCity(PARAMS, TINTED).props.map(key);
    const bare = generateCity(PARAMS, SWEEP).props.map(key);
    expect(bare.length).toBeGreaterThan(100);
    expect(tinted).toEqual(bare);
  });

  it('draws over the variants range of an archetype without tints', () => {
    const content: CityContent = { ...SWEEP, manifest: { props: [ROUND, { ...SQUARE, variants: 6 }, CAR] } };
    const squares = generateCity(PARAMS, content).props.filter((p) => p.defId === 'square');
    expect(squares.length).toBeGreaterThan(10);
    for (const p of squares) {
      expect(Number.isInteger(p.variant)).toBe(true);
      expect(p.variant).toBeGreaterThanOrEqual(0);
      expect(p.variant).toBeLessThan(6);
    }
    expect(new Set(squares.map((p) => p.variant)).size).toBeGreaterThanOrEqual(3);
  });

  it('falls back to the tint count for a bad variants value and floors a fraction', () => {
    const tinted = { ...SQUARE, tints: ['#111111', '#222222', '#333333'] };
    for (const bad of [0, -2, NaN, Infinity]) expect(variantRange({ ...tinted, variants: bad })).toBe(3);
    expect(variantRange({ ...SQUARE, variants: 0 })).toBe(0);
    expect(variantRange({ ...tinted, variants: 2.5 })).toBe(2);
    expect(variantRange(tinted)).toBe(3);
    expect(variantRange(ROUND)).toBe(0);
  });

  it('never moves a prop when variants are set', () => {
    const content: CityContent = {
      ...SWEEP,
      manifest: { props: [{ ...ROUND, variants: 4 }, { ...SQUARE, variants: 9 }, { ...CAR, tints: ['#aa0000'], variants: 5 }] },
    };
    const withVariants = generateCity(PARAMS, content).props.map(key);
    expect(withVariants.length).toBeGreaterThan(100);
    expect(withVariants).toEqual(generateCity(PARAMS, SWEEP).props.map(key));
    expect(generateCity(PARAMS, content)).toEqual(generateCity(PARAMS, content));
  });
});
