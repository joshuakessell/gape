import { describe, expect, it } from 'vitest';
import { Color } from 'three';
import { CITY } from '../content/city';
import { buildGroundGeometry } from '../scene/groundGeometry';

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

  it('has one quad per zone plus 4 outside quads', () => {
    expect(build.zones).toBe(CITY.zones.length);
    expect(build.outside).toBe(4);
    expect(pos.count).toBe((CITY.zones.length + 4) * 4);
    expect(index.count).toBe((CITY.zones.length + 4) * 6);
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

describe('play bounds', () => {
  it('are the city bounds, half extents 59', async () => {
    const { PLAY_BOUNDS } = await import('../holeState');
    expect(PLAY_BOUNDS).toEqual({ halfW: 59, halfH: 59 });
    expect(PLAY_BOUNDS).toBe(CITY.bounds);
  });
});
