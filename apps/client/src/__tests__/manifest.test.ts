import { DEFAULT_ROUND_CONFIG, benchmarkAt } from '@gape/shared';
import { describe, expect, it } from 'vitest';
import { MANIFEST } from '../content/manifest';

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
});
