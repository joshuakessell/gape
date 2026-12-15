import { describe, expect, it } from 'vitest';
import {
  CITY_GAP,
  type CityProp,
  type PropDef,
  type ZoneKind,
  dimsFor,
  footprintBox,
  generateCity,
  insideRect,
  isAxisYaw,
  lowestPointY,
  rectsOverlap,
} from '@gape/shared';
import { CITY, CITY_PARAMS, PROP_RULES } from '../content/city';
import { MANIFEST } from '../content/manifest';

/** Where each archetype may stand (CONTEXT placement rules). Every manifest archetype has an entry. */
const ALLOWED: Record<string, ZoneKind[]> = {
  pebble: ['road', 'plaza', 'park'],
  cone: ['road', 'plaza'],
  can: ['sidewalk', 'park'],
  litter: ['sidewalk', 'park', 'road', 'plaza'],
  bin: ['sidewalk', 'park'],
  lamp: ['sidewalk'],
  hydrant: ['sidewalk'],
  sign: ['sidewalk'],
  bench: ['sidewalk', 'park'],
  crate: ['plaza'],
  kiosk: ['plaza'],
  car: ['road'],
  bus: ['road'],
  tree: ['park'],
  bigtree: ['park'],
  building: ['lot'],
  tower: ['lot'],
  mailbox: ['sidewalk'],
  bicycle: ['sidewalk'],
  planter: ['plaza'],
  shrub: ['park'],
  picnic: ['park'],
  fountain: ['plaza'],
};

const DEFS = new Map<string, PropDef>(MANIFEST.props.map((d) => [d.id, d]));
const defOf = (p: CityProp): PropDef => DEFS.get(p.defId)!;
const zoneOf = (p: CityProp) => CITY.zones[p.zoneId]!;

describe('PROP_RULES and the generated props', () => {
  it('is the same every time', () => {
    const again = generateCity(CITY_PARAMS, { manifest: MANIFEST, rules: PROP_RULES });
    expect(again.props).toEqual(CITY.props);
  });

  it('puts every prop in a zone kind its archetype belongs in', () => {
    for (const p of CITY.props) expect(ALLOWED[p.defId], p.defId).toContain(zoneOf(p).kind);
  });

  it('has a rule, and at least one placed prop, for every archetype', () => {
    for (const d of MANIFEST.props) {
      expect(PROP_RULES.some((r) => r.defId === d.id), `${d.id} rule`).toBe(true);
      expect(CITY.props.some((p) => p.defId === d.id), `${d.id} placed`).toBe(true);
    }
  });

  it('has an allowed-zone entry for exactly the manifest archetypes', () => {
    expect(Object.keys(ALLOWED).sort()).toEqual(MANIFEST.props.map((d) => d.id).sort());
  });

  it.each(['car', 'bus'])('parks every %s on a road segment, its long side along the road', (id) => {
    const parked = CITY.props.filter((p) => p.defId === id);
    expect(parked.length).toBeGreaterThan(0);
    for (const c of parked) {
      const z = zoneOf(c);
      expect(z.kind).toBe('road');
      expect(z.intersection).toBe(false);
      const quarterTurnsOdd = Math.abs(Math.round(c.rotationY / (Math.PI / 2))) % 2 === 1;
      expect(quarterTurnsOdd).toBe(z.axis === 'z');
    }
  });

  it('puts exactly one building or tower on every lot, centred and turned to the block', () => {
    const lots = CITY.zones.filter((z) => z.kind === 'lot');
    expect(lots.length).toBeGreaterThan(0);
    for (const lot of lots) {
      const on = CITY.props.filter((p) => p.zoneId === lot.id);
      expect(on, `lot ${lot.id}`).toHaveLength(1);
      expect(['building', 'tower']).toContain(on[0]!.defId);
      expect(on[0]!.pos.x).toBeCloseTo((lot.rect.x0 + lot.rect.x1) / 2, 9);
      expect(on[0]!.pos.z).toBeCloseTo((lot.rect.z0 + lot.rect.z1) / 2, 9);
      expect(isAxisYaw(on[0]!.rotationY)).toBe(true);
    }
  });

  it('places nothing but buildings and towers on lots, and both kinds occur', () => {
    const onLots = CITY.props.filter((p) => zoneOf(p).kind === 'lot');
    expect(onLots.every((p) => p.defId === 'building' || p.defId === 'tower')).toBe(true);
    expect(onLots.some((p) => p.defId === 'tower')).toBe(true);
    expect(onLots.some((p) => p.defId === 'building')).toBe(true);
  });

  it('rests every prop on the ground: lowest point of its seeded pose is 0', () => {
    for (const p of CITY.props) {
      const d = defOf(p);
      const q = { x: 0, y: Math.sin(p.rotationY / 2), z: 0, w: Math.cos(p.rotationY / 2) };
      expect(Math.abs(lowestPointY(dimsFor(d), d.height / 2, q))).toBeLessThan(1e-9);
    }
  });

  it('keeps every footprint inside the bounds and every pair at least the gap apart', () => {
    const { halfW, halfH } = CITY.bounds;
    const map = { x0: -halfW, z0: -halfH, x1: halfW, z1: halfH };
    const boxes = CITY.props.map((p) => footprintBox(defOf(p), p.pos, p.rotationY));
    const bad: string[] = [];
    boxes.forEach((a, i) => {
      if (!insideRect(a, map)) bad.push(`${i} outside the map`);
      for (let j = i + 1; j < boxes.length; j++) if (rectsOverlap(a, boxes[j]!, CITY_GAP - 1e-6)) bad.push(`${i} and ${j}`);
    });
    expect(bad).toEqual([]);
  });

  it('numbers uids from 0 and holds a few hundred to about a thousand props', () => {
    expect(CITY.props.map((p) => p.uid)).toEqual(CITY.props.map((_, i) => i));
    expect(CITY.props.length).toBeGreaterThanOrEqual(300);
    expect(CITY.props.length).toBeLessThanOrEqual(1100);
  });
});
