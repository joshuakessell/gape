import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../layout.js';
import { generateCity } from '../city/generate.js';
import { assertCityParams, blockStart, halfExtent } from '../city/zones.js';
import type { CityModel, CityParams, Rect, Zone } from '../city/types.js';

const PARAMS: CityParams = {
  blocks: 4,
  block: 22,
  sidewalk: 3,
  road: 6,
  lotsPerSide: 2,
  quadrantUses: ['lots', 'lots', 'park', 'plaza'],
  seed: 1337,
};

const area = (r: Rect): number => (r.x1 - r.x0) * (r.z1 - r.z0);

function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const h = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0);
  return w > 0 && h > 0 ? w * h : 0;
}

const contains = (r: Rect, x: number, z: number): boolean => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1;

function countKind(city: CityModel, kind: Zone['kind']): number {
  return city.zones.filter((z) => z.kind === kind).length;
}

function quadrantUses(city: CityModel, qx: number, qz: number): string[] {
  const n = city.params.blocks;
  const out: string[] = [];
  for (let b = 0; b < 4; b++) {
    const ix = qx * 2 + (b % 2);
    const iz = qz * 2 + Math.floor(b / 2);
    out.push(city.uses[iz * n + ix]!);
  }
  return out.sort();
}

function expectEveryQuadrantMixed(city: CityModel): void {
  const q = city.params.blocks / 2;
  for (let qz = 0; qz < q; qz++) {
    for (let qx = 0; qx < q; qx++) expect(quadrantUses(city, qx, qz)).toEqual(['lots', 'lots', 'park', 'plaza']);
  }
}

function expectExactPartition(city: CityModel): void {
  const width = halfExtent(city.params) * 2;
  const total = city.zones.reduce((sum, z) => sum + area(z.rect), 0);
  expect(total).toBe(width * width);
  for (let i = 0; i < city.zones.length; i++) {
    for (let j = i + 1; j < city.zones.length; j++) {
      expect(overlapArea(city.zones[i]!.rect, city.zones[j]!.rect)).toBe(0);
    }
  }
}

describe('generateCity layout', () => {
  const city = generateCity(PARAMS);

  it('is 118 wide with half extents 59 and 169 zones', () => {
    expect(city.bounds).toEqual({ halfW: 59, halfH: 59 });
    expect(city.zones).toHaveLength(169);
  });

  it('tiles the play area exactly: summed area 13924 and no two zones overlap', () => {
    expect(city.zones.reduce((sum, z) => sum + area(z.rect), 0)).toBe(13924);
    expectExactPartition(city);
  });

  it('puts every one of 10000 seeded points in exactly one zone', () => {
    const rng = mulberry32(99);
    for (let n = 0; n < 10000; n++) {
      const x = rng() * 118 - 59;
      const z = rng() * 118 - 59;
      expect(city.zones.filter((zone) => contains(zone.rect, x, z))).toHaveLength(1);
    }
  });

  it('has the planned zone counts', () => {
    expect(city.zones.filter((z) => z.kind === 'road' && z.intersection)).toHaveLength(25);
    expect(city.zones.filter((z) => z.kind === 'road' && !z.intersection)).toHaveLength(40);
    expect(countKind(city, 'sidewalk')).toBe(64);
    expect(countKind(city, 'lot')).toBe(32);
    expect(countKind(city, 'park')).toBe(4);
    expect(countKind(city, 'plaza')).toBe(4);
  });

  it('numbers zones by their index and tags roads with no block', () => {
    city.zones.forEach((z, i) => {
      expect(z.id).toBe(i);
      expect(z.block === -1).toBe(z.kind === 'road');
    });
  });

  it('runs every road segment along its long side', () => {
    for (const z of city.zones.filter((r) => r.kind === 'road' && !r.intersection)) {
      const alongX = z.rect.x1 - z.rect.x0 > z.rect.z1 - z.rect.z0;
      expect(z.axis).toBe(alongX ? 'x' : 'z');
    }
  });

  it('gives every 2 x 2-block quadrant two lot blocks, one park and one plaza', () => {
    expectEveryQuadrantMixed(city);
  });

  it('starts the hole on the central intersection', () => {
    const centre = city.zones.find((z) => contains(z.rect, 0, 0));
    expect(centre?.kind).toBe('road');
    expect(centre?.intersection).toBe(true);
  });

  it('places blocks with the road between them', () => {
    expect(blockStart(PARAMS, 0)).toBe(-53);
    expect(blockStart(PARAMS, 1)).toBe(-25);
  });
});

describe('generateCity determinism', () => {
  it('gives deep-equal models for the same params', () => {
    expect(generateCity(PARAMS)).toEqual(generateCity({ ...PARAMS }));
  });

  it('keeps the partition and quadrant mix for seeds 1 to 20', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const city = generateCity({ ...PARAMS, seed });
      expectExactPartition(city);
      expectEveryQuadrantMixed(city);
    }
  }, 30_000); // 20 full cities: ~1.5 s locally, ~7 s on the CI runner (over the 5 s default)

  it('shuffles the block uses differently for different seeds', () => {
    const uses = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) uses.add(generateCity({ ...PARAMS, seed }).uses.join());
    expect(uses.size).toBeGreaterThan(1);
  });
});

describe('assertCityParams', () => {
  const bad = (patch: Partial<CityParams>): (() => void) => () => assertCityParams({ ...PARAMS, ...patch });

  it('accepts the game params', () => {
    expect(() => assertCityParams(PARAMS)).not.toThrow();
  });

  it('rejects an odd, zero or fractional block count', () => {
    expect(bad({ blocks: 3 })).toThrow(/blocks/);
    expect(bad({ blocks: 0 })).toThrow(/blocks/);
    expect(bad({ blocks: 2.5 })).toThrow(/blocks/);
  });

  it('rejects non-finite or non-positive sizes', () => {
    expect(bad({ road: Number.NaN })).toThrow(/road/);
    expect(bad({ block: Number.POSITIVE_INFINITY })).toThrow(/block/);
    expect(bad({ sidewalk: 0 })).toThrow(/sidewalk/);
    expect(bad({ seed: Number.NaN })).toThrow(/seed/);
    expect(bad({ seed: 1.5 })).toThrow(/seed/);
    expect(bad({ seed: -1 })).toThrow(/seed/);
    expect(bad({ seed: 0xffffffff })).toThrow(/seed/);
  });

  it('rejects a sidewalk too wide for the block', () => {
    expect(bad({ sidewalk: 11 })).toThrow(/sidewalk/);
  });

  it('rejects a quadrant use list that is not exactly four known uses', () => {
    expect(bad({ quadrantUses: ['lots', 'lots', 'park'] })).toThrow(/quadrantUses/);
    expect(bad({ quadrantUses: ['lots', 'lots', 'park', 'mall' as 'park'] })).toThrow(/quadrantUses/);
  });

  it('rejects zero lots per side', () => {
    expect(bad({ lotsPerSide: 0 })).toThrow(/lotsPerSide/);
  });

  it('is enforced by generateCity', () => {
    expect(() => generateCity({ ...PARAMS, blocks: 3 })).toThrow(/blocks/);
  });
});
