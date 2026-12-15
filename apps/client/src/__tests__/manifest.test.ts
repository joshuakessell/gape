import { DEFAULT_ROUND_CONFIG, PLACE_GAP, SPAWN_CLEAR_RADIUS, benchmarkAt, placeProps, placementRadius } from '@gape/shared';
import { describe, expect, it } from 'vitest';
import { MANIFEST } from '../content/manifest';
import { PLAY_BOUNDS } from '../holeState';

interface Circle {
  x: number;
  z: number;
  r: number;
}

describe('Phase 1 prop supply', () => {
  it('has room in every instance buffer', () => {
    for (const def of MANIFEST.props) expect(def.maxInstances).toBeGreaterThanOrEqual(def.spawnCount);
  });

  it('places 260 props, within the 300 budget', () => {
    const total = MANIFEST.props.reduce((n, d) => n + d.spawnCount, 0);
    expect(total).toBe(260);
    expect(total).toBeLessThanOrEqual(300);
  });

  it('holds enough points to reach the 13th benchmark', () => {
    const points = MANIFEST.props.reduce((n, d) => n + d.points * d.spawnCount, 0);
    expect(points).toBeGreaterThanOrEqual(benchmarkAt(12, DEFAULT_ROUND_CONFIG));
  });

  it('seeds a layout with no overlapping props, a clear start point and every circle in bounds', () => {
    const radius = new Map(MANIFEST.props.map((d) => [d.id, placementRadius(d)]));
    const placed = placeProps(MANIFEST, PLAY_BOUNDS, 1337);
    const circles = placed.map((p) => ({ x: p.pos.x, z: p.pos.z, r: radius.get(p.defId)! }));
    const tooClose = (a: Circle, b: Circle): boolean => Math.hypot(a.x - b.x, a.z - b.z) < a.r + b.r + PLACE_GAP;
    for (const c of circles) {
      expect(Math.hypot(c.x, c.z)).toBeGreaterThanOrEqual(SPAWN_CLEAR_RADIUS + c.r);
      expect(Math.abs(c.x) + c.r).toBeLessThanOrEqual(PLAY_BOUNDS.halfW);
      expect(Math.abs(c.z) + c.r).toBeLessThanOrEqual(PLAY_BOUNDS.halfH);
    }
    const overlaps = circles.flatMap((a, i) => circles.slice(i + 1).filter((b) => tooClose(a, b)));
    expect(overlaps).toHaveLength(0);
  });
});
