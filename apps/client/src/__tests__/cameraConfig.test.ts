import { describe, expect, it } from 'vitest';
import { zoomForViewport } from '../scene/cameraConfig';

describe('zoomForViewport', () => {
  it('keeps 18 world units on the short side in both orientations', () => {
    expect(zoomForViewport(390, 844)).toBeCloseTo(390 / 18, 6);
    expect(zoomForViewport(844, 390)).toBeCloseTo(390 / 18, 6);
  });

  it('never returns 0 or NaN', () => {
    expect(zoomForViewport(0, 0)).toBe(1);
    expect(zoomForViewport(NaN, 500)).toBe(1);
  });
});
