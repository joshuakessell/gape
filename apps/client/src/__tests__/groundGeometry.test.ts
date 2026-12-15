import { describe, expect, it } from 'vitest';
import { Color } from 'three';
import { CITY } from '../content/city';
import { buildGroundGeometry } from '../scene/groundGeometry';
import { MARK_COLORS } from '../scene/palette';

const MARGIN = 72;

function triangles(index: ArrayLike<number>): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < index.length; i += 3) out.push([index[i]!, index[i + 1]!, index[i + 2]!]);
  return out;
}

function normalY(pos: ArrayLike<number>, tri: number[]): number {
  const p = tri.map((v) => [pos[v * 3]!, pos[v * 3 + 1]!, pos[v * 3 + 2]!]);
  const [e1x, e1z] = [p[1]![0]! - p[0]![0]!, p[1]![2]! - p[0]![2]!];
  const [e2x, e2z] = [p[2]![0]! - p[0]![0]!, p[2]![2]! - p[0]![2]!];
  return e1z * e2x - e1x * e2z;
}

describe('buildGroundGeometry (zones and outside ring)', () => {
  const build = buildGroundGeometry(CITY, MARGIN);
  const pos = build.geometry.getAttribute('position');
  const color = build.geometry.getAttribute('aColor');
  const index = build.geometry.getIndex()!;

  it('has one quad per zone plus 4 outside quads, then the marks', () => {
    expect(build.zones).toBe(CITY.zones.length);
    expect(build.outside).toBe(4);
    const quads = CITY.zones.length + 4 + build.marks;
    expect(pos.count).toBe(quads * 4);
    expect(index.count).toBe(quads * 6);
  });

  it('faces every triangle up', () => {
    for (const tri of triangles(index.array)) expect(normalY(pos.array, tri)).toBeGreaterThan(0);
  });

  it('reaches exactly bounds + margin on every side', () => {
    const far = CITY.bounds.halfW + MARGIN;
    let [minX, maxX, minZ, maxZ] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let v = 0; v < pos.count; v++) {
      [minX, maxX] = [Math.min(minX, pos.getX(v)), Math.max(maxX, pos.getX(v))];
      [minZ, maxZ] = [Math.min(minZ, pos.getZ(v)), Math.max(maxZ, pos.getZ(v))];
    }
    expect([minX, maxX, minZ, maxZ]).toEqual([-far, far, -far, far]);
  });

  it('colours a road vertex with the linear-space road colour', () => {
    const road = new Color('#3a3f4b');
    const first = CITY.zones.findIndex((z) => z.kind === 'road');
    const v = first * 4;
    expect([color.getX(v), color.getY(v), color.getZ(v)]).toEqual([
      Math.fround(road.r),
      Math.fround(road.g),
      Math.fround(road.b),
    ]);
  });
});

const EPS = 0.001;

function vertexRects(pos: { count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number }, from: number, count: number) {
  const out: { x0: number; z0: number; x1: number; z1: number; y: number }[] = [];
  for (let q = from; q < from + count; q++) {
    const [a, c] = [q * 4, q * 4 + 2];
    out.push({ x0: pos.getX(a), z0: pos.getZ(a), x1: pos.getX(c), z1: pos.getZ(c), y: pos.getY(a) });
  }
  return out;
}

function insideSome(r: { x0: number; z0: number; x1: number; z1: number }, kind: string): boolean {
  const zones = CITY.zones.filter((z) => z.kind === kind);
  const pts = [
    [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2],
    [r.x0 + EPS, r.z0 + EPS],
    [r.x1 - EPS, r.z1 - EPS],
    [r.x0 + EPS, r.z1 - EPS],
    [r.x1 - EPS, r.z0 + EPS],
  ];
  return pts.every(([x, z]) => zones.some((q) => x! >= q.rect.x0 && x! < q.rect.x1 && z! >= q.rect.z0 && z! < q.rect.z1));
}

describe('buildGroundGeometry marks', () => {
  const build = buildGroundGeometry(CITY, MARGIN);
  const pos = build.geometry.getAttribute('position');
  const color = build.geometry.getAttribute('aColor');
  const flat = build.zones + build.outside;
  const marks = vertexRects(pos, flat, build.marks);
  const kerbs = marks.slice(0, 64);
  const lanes = marks.slice(64, 264);
  const lines = marks.slice(264);

  it('draws 64 kerbs, 200 lane dashes and parking lines in plazas', () => {
    expect(kerbs).toHaveLength(64);
    expect(lanes).toHaveLength(200);
    expect(lines).toHaveLength(48);
  });

  it('keeps kerbs inside sidewalks, dashes inside road segments and parking lines inside plazas', () => {
    for (const r of kerbs) expect(insideSome(r, 'sidewalk')).toBe(true);
    for (const r of lanes) expect(insideSome(r, 'road')).toBe(true);
    for (const r of lines) expect(insideSome(r, 'plaza')).toBe(true);
  });

  it('puts dashes on non-intersection road centrelines only', () => {
    const squares = CITY.zones.filter((z) => z.intersection);
    for (const r of lanes) {
      const [cx, cz] = [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2];
      expect(squares.some((q) => cx >= q.rect.x0 && cx < q.rect.x1 && cz >= q.rect.z0 && cz < q.rect.z1)).toBe(false);
    }
  });

  it('layers the heights: zones 0, kerbs 0.008, lanes and parking 0.012, all below the 0.02 lip', () => {
    for (let v = 0; v < flat * 4; v++) expect(pos.getY(v)).toBe(0);
    for (const r of kerbs) expect(r.y).toBeCloseTo(0.008, 6);
    for (const r of [...lanes, ...lines]) expect(r.y).toBeCloseTo(0.012, 6);
  });

  it('puts every zone and outside triangle before every mark triangle in the index buffer', () => {
    const index = build.geometry.getIndex()!;
    for (let t = 0; t < index.count / 3; t++) {
      const y = pos.getY(index.getX(t * 3));
      expect(y === 0).toBe(t < flat * 2);
    }
  });

  it('colours the marks from MARK_COLORS', () => {
    const at = (quad: number) => [color.getX(quad * 4), color.getY(quad * 4), color.getZ(quad * 4)].map((c) => Math.fround(c!));
    const lin = (hex: string) => [new Color(hex).r, new Color(hex).g, new Color(hex).b].map(Math.fround);
    expect(at(flat)).toEqual(lin(MARK_COLORS.kerb));
    expect(at(flat + 64)).toEqual(lin(MARK_COLORS.lane));
    expect(at(flat + 264)).toEqual(lin(MARK_COLORS.parking));
  });
});

describe('play bounds', () => {
  it('are the city bounds, half extents 59', async () => {
    const { PLAY_BOUNDS } = await import('../holeState');
    expect(PLAY_BOUNDS).toEqual({ halfW: 59, halfH: 59 });
    expect(PLAY_BOUNDS).toBe(CITY.bounds);
  });
});
