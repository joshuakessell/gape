import { describe, expect, it } from 'vitest';
import { speedForRadius } from '../holeState';
import { viewUnitsForRadius, zoomForViewport } from '../scene/cameraConfig';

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
