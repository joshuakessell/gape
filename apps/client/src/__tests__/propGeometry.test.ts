import { Box3, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { MANIFEST } from '../content/manifest';
import { geometryFor } from '../scene/propGeometry';

const defOf = (id: string) => MANIFEST.props.find((d) => d.id === id)!;
const boxOf = (g: BufferGeometry): Box3 => {
  g.computeBoundingBox();
  return g.boundingBox!;
};
const count = (g: BufferGeometry): number => g.getAttribute('position').count;

describe('geometryFor', () => {
  it('merges the car parts: both boxes of vertices, 3 colour values per vertex', () => {
    const g = geometryFor(defOf('car'));
    expect(count(g)).toBe(2 * 24);
    expect(g.getAttribute('color').count).toBe(count(g));
    expect(g.getAttribute('color').itemSize).toBe(3);
  });

  it('keeps the car inside its hull: x within 1.5, y within 0.7, z within 0.75 of the centre', () => {
    const box = boxOf(geometryFor(defOf('car')));
    expect(box.max.x).toBeCloseTo(1.5, 6);
    expect(box.min.x).toBeCloseTo(-1.5, 6);
    expect(box.max.y).toBeCloseTo(0.7, 6);
    expect(box.min.y).toBeCloseTo(-0.7, 6);
    expect(box.max.z).toBeCloseTo(0.75, 6);
    expect(box.min.z).toBeCloseTo(-0.75, 6);
  });

  it('paints the car body white, so its instance tint shows exactly, and the cabin dark', () => {
    const colors = geometryFor(defOf('car')).getAttribute('color');
    expect([colors.getX(0), colors.getY(0), colors.getZ(0)]).toEqual([1, 1, 1]);
    expect(colors.getX(24)).toBeLessThan(0.1);
  });

  it('gives a single-primitive prop its hull as the bounding box', () => {
    const box = boxOf(geometryFor(defOf('kiosk')));
    expect(box.max.x).toBeCloseTo(1.8, 6);
    expect(box.max.y).toBeCloseTo(1.5, 6);
    expect(box.max.z).toBeCloseTo(1.8, 6);
    expect(box.min.y).toBeCloseTo(-1.5, 6);
  });

  it('stands a tree inside its hull with the crown on top of the trunk', () => {
    const box = boxOf(geometryFor(defOf('tree')));
    expect(box.max.y).toBeCloseTo(2.0, 6);
    expect(box.min.y).toBeCloseTo(-2.0, 6);
    expect(box.max.x).toBeLessThanOrEqual(1.4 + 1e-6);
    expect(box.max.x).toBeGreaterThan(1.2);
  });
});
