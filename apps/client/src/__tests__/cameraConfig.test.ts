import { describe, expect, it } from 'vitest';
import { MAX_DT, speedForRadius } from '../holeState';
import { OrthographicCamera, Vector3 } from 'three';
import { RING_DEPTH, RING_TELEPORT, STAGES } from '@gape/shared';
import { MANIFEST } from '../content/manifest';
import {
  CAMERA_FAR,
  CAMERA_NEAR,
  CAMERA_OFFSET,
  CAMERA_PULLBACK,
  GROUND_MARGIN,
  MAX_ASPECT,
  viewDepthSpan,
  viewReach,
  viewUnitsForRadius,
  zoomForViewport,
} from '../scene/cameraConfig';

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

  it.each(STAGES.map((st) => st.radius))('covers the whole view at stage radius %s from any spot in the play area', (r) => {
    expect(GROUND_MARGIN).toBeGreaterThanOrEqual(viewReach(r));
  });

  it('needs less ground at smaller radii and narrower screens', () => {
    expect(viewReach(1.5)).toBeLessThan(viewReach(abyss));
    expect(viewReach(abyss, 1.5)).toBeLessThan(viewReach(abyss));
  });
});

describe('camera depth range', () => {
  const tallest = Math.max(...MANIFEST.props.map((d) => d.height));
  const radii = STAGES.map((s) => s.radius);
  const offsetLength = Math.hypot(CAMERA_OFFSET.x, CAMERA_OFFSET.y, CAMERA_OFFSET.z);

  it.each(radii)('keeps the tallest prop and the pit inside near and far on every phone aspect (radius %s)', (r) => {
    for (const aspect of [1, 16 / 9, MAX_ASPECT]) {
      const { nearest, farthest } = viewDepthSpan(r, tallest, aspect);
      expect(nearest).toBeGreaterThanOrEqual(CAMERA_NEAR + 1);
      expect(farthest).toBeLessThanOrEqual(CAMERA_FAR - 1);
    }
  });

  it('would have clipped the Abyss screen bottom at the old distance and near plane', () => {
    const abyss = radii[radii.length - 1]!;
    const { nearest } = viewDepthSpan(abyss, tallest);
    const oldNearest = nearest - (CAMERA_PULLBACK - 1) * offsetLength; // same view, camera at the old distance
    expect(oldNearest).toBeLessThan(0.1);
  });

  it('matches a real orthographic camera at Abyss on a 390 x 858 canvas', () => {
    const abyss = radii[radii.length - 1]!;
    const [w, h] = [390, 858];
    const cam = new OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, CAMERA_NEAR, CAMERA_FAR);
    cam.zoom = zoomForViewport(w, h, abyss);
    cam.position.set(CAMERA_OFFSET.x * CAMERA_PULLBACK, CAMERA_OFFSET.y * CAMERA_PULLBACK, CAMERA_OFFSET.z * CAMERA_PULLBACK);
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    const sinE = CAMERA_OFFSET.y / offsetLength;
    const cosE = Math.hypot(CAMERA_OFFSET.x, CAMERA_OFFSET.z) / offsetLength;
    const hv = (viewUnitsForRadius(abyss) * (h / w)) / 2;
    const away = new Vector3(-CAMERA_OFFSET.x, 0, -CAMERA_OFFSET.z).normalize(); // ground direction of screen-up
    // A point at height y whose screen position is v above the view centre sits (v - y cosE) / sinE along `away`.
    const depthOf = (v: number, y: number): number => {
      const p = away.clone().multiplyScalar((v - y * cosE) / sinE).setY(y).project(cam);
      expect(Math.abs(p.y)).toBeCloseTo(Math.abs(v) / hv, 5);
      expect(p.z).toBeGreaterThan(-1);
      expect(p.z).toBeLessThan(1);
      return CAMERA_NEAR + ((p.z + 1) / 2) * (CAMERA_FAR - CAMERA_NEAR);
    };
    const span = viewDepthSpan(abyss, 11, h / w);
    expect(Math.abs(depthOf(-hv, 11) - span.nearest)).toBeLessThan(0.5);
    expect(Math.abs(depthOf(hv, -RING_DEPTH) - span.farthest)).toBeLessThan(0.5);
  });
});
