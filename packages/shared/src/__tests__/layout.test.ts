import { describe, expect, it } from 'vitest';
import { PLACE_GAP, SPAWN_CLEAR_RADIUS, mulberry32, placeProps, placementRadius } from '../layout.js';
import { type ContentManifest, type PropDef, circumscribedRadius } from '../manifest.js';

const manifest: ContentManifest = {
  props: [
    { id: 'cube', shape: 'box', class: 'small', footprintRadius: 0.5, height: 1, points: 1, color: '#fff', spawnCount: 3, maxInstances: 10 },
    { id: 'pole', shape: 'cylinder', class: 'medium', footprintRadius: 0.2, height: 4, points: 5, color: '#aaa', spawnCount: 2, maxInstances: 10 },
  ],
};
const bounds = { halfW: 20, halfH: 20 };

describe('mulberry32', () => {
  it('is deterministic for a given seed', () => {
    const a = mulberry32(123);
    const b = mulberry32(123);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('returns values in [0, 1)', () => {
    const r = mulberry32(7);
    for (let i = 0; i < 200; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('placeProps', () => {
  it('places spawnCount of each archetype', () => {
    const placed = placeProps(manifest, bounds, 42);
    expect(placed.length).toBe(5);
    expect(placed.filter((p) => p.defId === 'cube').length).toBe(3);
    expect(placed.filter((p) => p.defId === 'pole').length).toBe(2);
  });

  it('treats a missing spawnCount as 0', () => {
    const bare: PropDef = { id: 'pole', shape: 'cylinder', class: 'medium', footprintRadius: 0.2, height: 4, points: 5, color: '#aaa' };
    const placed = placeProps({ props: [manifest.props[0]!, bare] }, bounds, 42);
    expect(placed.map((p) => p.defId)).toEqual(['cube', 'cube', 'cube']);
  });

  it('is deterministic and assigns unique uids', () => {
    const a = placeProps(manifest, bounds, 42);
    const b = placeProps(manifest, bounds, 42);
    expect(a).toEqual(b);
    expect(new Set(a.map((p) => p.uid)).size).toBe(a.length);
  });

  it('keeps every prop footprint inside the play area', () => {
    const placed = placeProps(manifest, bounds, 99);
    for (const p of placed) {
      expect(Math.abs(p.pos.x)).toBeLessThanOrEqual(bounds.halfW);
      expect(Math.abs(p.pos.z)).toBeLessThanOrEqual(bounds.halfH);
    }
  });
});

describe('placementRadius', () => {
  const def = (shape: PropDef['shape'], footprintRadius: number): PropDef => ({
    id: 'x', shape, class: 'small', footprintRadius, height: 1, points: 1, color: '#fff', spawnCount: 1, maxInstances: 1,
  });

  it('is the circumscribed radius for a box and the footprint for anything round', () => {
    expect(placementRadius(def('box', 1))).toBe(Math.SQRT2);
    expect(placementRadius(def('cylinder', 0.5))).toBe(0.5);
    expect(placementRadius(def('cone', 0.4))).toBe(0.4);
  });

  it('is the shared circumscribed radius for every shape, rectangles included', () => {
    const rect = { ...def('box', 1.5), halfDepth: 0.75 };
    for (const d of [def('box', 1), def('cylinder', 0.5), def('cone', 0.4), rect]) {
      expect(placementRadius(d)).toBe(circumscribedRadius(d));
    }
    expect(placementRadius(rect)).toBe(Math.hypot(1.5, 0.75));
  });
});

describe('placeProps separation', () => {
  const radii = new Map(manifest.props.map((d) => [d.id, placementRadius(d)]));
  const big: ContentManifest = {
    props: [
      { ...manifest.props[0]!, spawnCount: 40 },
      { ...manifest.props[1]!, spawnCount: 20 },
    ],
  };
  const world = { halfW: 10, halfH: 10 };

  it('keeps every pair apart by their radii plus the gap and the start point clear', () => {
    const placed = placeProps(big, world, 1337);
    expect(placed).toHaveLength(60);
    for (const [i, a] of placed.entries()) {
      const ra = radii.get(a.defId)!;
      expect(Math.hypot(a.pos.x, a.pos.z)).toBeGreaterThanOrEqual(SPAWN_CLEAR_RADIUS + ra);
      expect(Math.abs(a.pos.x) + ra).toBeLessThanOrEqual(world.halfW);
      for (const b of placed.slice(i + 1)) {
        const gap = Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
        expect(gap).toBeGreaterThanOrEqual(ra + radii.get(b.defId)! + PLACE_GAP);
      }
    }
  });

  it('is deterministic for a seed', () => {
    expect(placeProps(big, world, 1337)).toEqual(placeProps(big, world, 1337));
  });

  it('still returns every prop when the area is too crowded to separate them', () => {
    const crowded: ContentManifest = { props: [{ ...manifest.props[0]!, footprintRadius: 0.5, spawnCount: 50 }] };
    const a = placeProps(crowded, { halfW: 1.5, halfH: 1.5 }, 5);
    expect(a).toHaveLength(50);
    expect(placeProps(crowded, { halfW: 1.5, halfH: 1.5 }, 5)).toEqual(a);
  });
});
