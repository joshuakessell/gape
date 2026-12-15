import { describe, expect, it } from 'vitest';
import { MAX_DT, speedForRadius } from '../holeState';
import { RING_TELEPORT, STAGES } from '@gape/shared';
import { GROUND_MARGIN, MAX_ASPECT, viewReach, viewUnitsForRadius, zoomForViewport } from '../scene/cameraConfig';

describe('zoomForViewport', () => {
  it('keeps 18 world units on the short side in both orientations', () => {
    expect(zoomForViewport(390, 844)).toBeCloseTo(390 / 18, 6);
    expect(zoomForViewport(844, 390)).toBeCloseTo(390 / 18, 6);
  });

  it('never returns 0 or NaN', () => {
    expect(zoomForViewport(0, 0)).toBe(1);
    expect(zoomForViewport(NaN, 500)).toBe(1);
    expect(zoomForViewport(0, 844, 5.2)).toBe(1);
  });

  it('zooms out with the hole radius', () => {
    expect(zoomForViewport(390, 844, 5.2)).toBeCloseTo(390 / viewUnitsForRadius(5.2), 10);
    expect(zoomForViewport(390, 844, 5.2)).toBeLessThan(zoomForViewport(390, 844));
  });
});

describe('ring teleport threshold', () => {
  it.each(STAGES.map((s) => s.radius))('is not reached by one worst-case frame of steering at radius %s', (r) => {
    expect(speedForRadius(r) * MAX_DT).toBeLessThan(RING_TELEPORT);
  });

  it('leaves Abyss steering (about 1.43 units a frame) a clear margin under it', () => {
    expect(speedForRadius(5.2) * MAX_DT).toBeCloseTo(1.43, 1);
  });
});

describe('viewUnitsForRadius', () => {
  it('is 18 at the start radius and about 43 at Abyss', () => {
    expect(viewUnitsForRadius(1.5)).toBe(18);
    expect(viewUnitsForRadius(5.2)).toBeCloseTo(43.0, 1);
  });

  it('never goes below the reference view', () => {
    expect(viewUnitsForRadius(0.01)).toBe(18);
  });
});

describe('speedForRadius', () => {
  it('is 12 at the start radius and never below it', () => {
    expect(speedForRadius(1.5)).toBe(12);
    expect(speedForRadius(0.5)).toBe(12);
  });

  it.each([2.0, 2.7, 3.8, 5.2])('scales with the view at radius %s', (r) => {
    expect(speedForRadius(r) / 12).toBeCloseTo(viewUnitsForRadius(r) / 18, 10);
  });
});

describe('ground margin', () => {
  const abyss = STAGES[STAGES.length - 1]!.radius;

  it('reaches about 62 units for an Abyss view on a 2.2:1 phone', () => {
    expect(viewReach(abyss, MAX_ASPECT)).toBeCloseTo(62.0, 0);
  });

  it('covers the Abyss view on the widest aspect, with headroom for camera lag', () => {
    expect(GROUND_MARGIN).toBeGreaterThanOrEqual(viewReach(abyss) * 1.1);
    expect(GROUND_MARGIN).toBeGreaterThan(viewReach(abyss, 16 / 9));
  });

  it('needs less ground at smaller radii and narrower screens', () => {
    expect(viewReach(1.5)).toBeLessThan(viewReach(abyss));
    expect(viewReach(abyss, 1.5)).toBeLessThan(viewReach(abyss));
  });
});
