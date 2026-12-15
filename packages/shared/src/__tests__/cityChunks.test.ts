import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../layout.js';
import type { PropDef } from '../manifest.js';
import { assignChunks, chunkGrid, chunkOf, chunkSpan } from '../city/chunks.js';
import { generateCity } from '../city/generate.js';
import { placeRules } from '../city/place.js';
import type { CityContent, CityParams, ZonedProp } from '../city/types.js';
import { buildZones } from '../city/zones.js';

const PARAMS: CityParams = {
  blocks: 4,
  block: 22,
  sidewalk: 3,
  road: 6,
  lotsPerSide: 2,
  quadrantUses: ['lots', 'lots', 'park', 'plaza'],
  seed: 1337,
};

const def = (id: string, shape: PropDef['shape'], r: number, height: number): PropDef => ({
  id,
  shape,
  class: 'medium',
  footprintRadius: r,
  height,
  points: 1,
  color: '#fff',
});

const CONTENT: CityContent = {
  manifest: { props: [def('lamp', 'cylinder', 0.25, 3.2), def('pebble', 'box', 0.35, 0.4), def('crate', 'box', 1, 1.8)] },
  rules: [
    { defId: 'lamp', zone: 'sidewalk', pattern: { kind: 'line', offset: 0, spacing: 12 } },
    { defId: 'crate', zone: 'plaza', pattern: { kind: 'scatter', perArea: 0.02 }, yaw: 'axis' },
    { defId: 'pebble', zone: 'road', pattern: { kind: 'scatter', perArea: 0.04 }, intersections: true },
  ],
};

describe('chunkGrid and chunkOf', () => {
  const grid = chunkGrid(PARAMS);

  it('has 8 chunks per side, each 14.75 wide, for the game params', () => {
    expect(grid.perSide).toBe(8);
    expect(grid.size).toBe(14.75);
  });

  it('numbers chunks by column plus per side times row, clamped to the grid', () => {
    expect(chunkOf(grid, -59, -59)).toBe(0);
    expect(chunkOf(grid, 58.99, 58.99)).toBe(63);
    expect(chunkOf(grid, 59, 0)).toBe(4 * 8 + 7);
    expect(chunkOf(grid, -100, 100)).toBe(7 * 8);
    expect(chunkOf(grid, -44.26, -59)).toBe(0);
    expect(chunkOf(grid, -44.25, -59)).toBe(1);
  });
});

describe('assignChunks', () => {
  const grid = chunkGrid(PARAMS);
  const at = (x: number, z: number, defId = 'lamp'): ZonedProp => ({ uid: 99, defId, pos: { x, z }, rotationY: 0, zoneId: 0 });

  it('sorts stably by chunk, renumbers uids and records ranges and tallest heights', () => {
    const input = [at(50, 50), at(-50, -50, 'pebble'), at(50, 51, 'crate'), at(-51, -50)];
    const { props, chunks } = assignChunks(input, grid, CONTENT.manifest);
    expect(props.map((p) => p.defId)).toEqual(['pebble', 'lamp', 'lamp', 'crate']);
    expect(props.map((p) => p.uid)).toEqual([0, 1, 2, 3]);
    expect(chunks).toHaveLength(64);
    expect(chunks[0]).toMatchObject({ first: 0, count: 2, top: 3.2 });
    expect(chunks[63]).toMatchObject({ first: 2, count: 2, top: 3.2 });
    expect(chunks[1]).toMatchObject({ first: 2, count: 0, top: 0 });
  });
});

describe('generated city chunks', () => {
  const city = generateCity(PARAMS, CONTENT);
  const heights = new Map(CONTENT.manifest.props.map((d) => [d.id, d.height]));

  it('has 64 chunks in index order whose counts sum to the prop count', () => {
    expect(city.chunks).toHaveLength(64);
    city.chunks.forEach((c, i) => expect(c.index).toBe(i));
    expect(city.chunks.reduce((n, c) => n + c.count, 0)).toBe(city.props.length);
    expect(city.props.length).toBeGreaterThan(100);
  });

  it('numbers uids from 0 with each chunk holding a contiguous range', () => {
    expect(city.props.map((p) => p.uid)).toEqual(city.props.map((_, i) => i));
    let next = 0;
    for (const c of city.chunks) {
      expect(c.first).toBe(next);
      next += c.count;
      for (let i = c.first; i < c.first + c.count; i++) expect(city.props[i]!.chunk).toBe(c.index);
    }
  });

  it('keeps each prop centre inside its chunk rect and top at the tallest member', () => {
    const bad: string[] = [];
    for (const c of city.chunks) {
      const members = city.props.slice(c.first, c.first + c.count);
      const tops = members.map((p) => heights.get(p.defId)!);
      if (c.top !== Math.max(0, ...tops)) bad.push(`chunk ${c.index} top ${c.top}`);
      for (const p of members) {
        const inX = p.pos.x >= c.rect.x0 && p.pos.x < c.rect.x1;
        const inZ = p.pos.z >= c.rect.z0 && p.pos.z < c.rect.z1;
        if (!inX || !inZ) bad.push(`prop ${p.uid} outside chunk ${c.index}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('tiles the play area with the chunk rects', () => {
    const first = city.chunks[0]!.rect;
    const last = city.chunks[63]!.rect;
    expect([first.x0, first.z0]).toEqual([-59, -59]);
    expect([last.x1, last.z1]).toEqual([59, 59]);
  });

  it('only reorders: the same props before and after assignment, and the same every run', () => {
    const rng = mulberry32(PARAMS.seed);
    const { zones } = buildZones(PARAMS, rng);
    const key = (p: ZonedProp): string => [p.defId, p.pos.x, p.pos.z, p.rotationY, p.zoneId].join('|');
    const before = placeRules(zones, CONTENT, rng).map(key).sort();
    expect(city.props.map(key).sort()).toEqual(before);
    expect(generateCity(PARAMS, CONTENT)).toEqual(city);
  });

  it('has 64 empty chunks without content', () => {
    const empty = generateCity(PARAMS);
    expect(empty.chunks).toHaveLength(64);
    expect(empty.chunks.every((c) => c.count === 0 && c.top === 0)).toBe(true);
  });
});

describe('chunkSpan', () => {
  const grid = { perSide: 8, size: 14.75, half: 59 };

  it('covers the chunks a sense circle overlaps', () => {
    expect(chunkSpan(grid, { x: 0, z: 0 }, 14.5)).toEqual({ colMin: 3, colMax: 4, rowMin: 3, rowMax: 4 });
  });

  it('clamps to the grid at a corner and for a huge radius', () => {
    expect(chunkSpan(grid, { x: 58, z: -58 }, 5)).toEqual({ colMin: 7, colMax: 7, rowMin: 0, rowMax: 0 });
    expect(chunkSpan(grid, { x: 0, z: 0 }, 200)).toEqual({ colMin: 0, colMax: 7, rowMin: 0, rowMax: 7 });
  });
});
