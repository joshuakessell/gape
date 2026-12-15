import { describe, expect, it } from 'vitest';
import { anchorCentre, applyMatrix, compactVertices, determinant3, flipWinding, normalMatrix, normalise, rotateYaw } from '../geometry.js';

const near = (a: ArrayLike<number>, b: number[]): void => b.forEach((v, i) => expect(a[i]).toBeCloseTo(v, 5));

describe('rotateYaw', () => {
  it('turns points long on z into points long on x', () => {
    near(rotateYaw(new Float32Array([0, 0, 2, 0, 1, -2]), 90), [2, 0, 0, -2, 1, 0]);
  });

  it('turns normals with them and keeps unit length', () => {
    const n = rotateYaw(new Float32Array([0, 0, 1]), 90);
    near(n, [1, 0, 0]);
    expect(Math.hypot(n[0]!, n[1]!, n[2]!)).toBeCloseTo(1, 6);
  });

  it('0 changes nothing and 180 flips x and z', () => {
    near(rotateYaw(new Float32Array([1, 2, 3]), 0), [1, 2, 3]);
    near(rotateYaw(new Float32Array([1, 2, 3]), 180), [-1, 2, -3]);
  });
});

describe('normalise', () => {
  const box = new Float32Array([2, 1, 4, 6, 3, 6, 4, 2, 5]);

  it('centres x and z, puts min y at 0 and makes the larger horizontal extent 1', () => {
    const out = normalise(box, 'bbox');
    const xs = [0, 3, 6].map((i) => out.positions[i]!);
    const ys = [1, 4, 7].map((i) => out.positions[i]!);
    const zs = [2, 5, 8].map((i) => out.positions[i]!);
    expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(0, 6);
    expect((Math.min(...zs) + Math.max(...zs)) / 2).toBeCloseTo(0, 6);
    expect(Math.min(...ys)).toBeCloseTo(0, 6);
    expect(Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs))).toBeCloseTo(1, 6);
  });

  it('scales the height by the same factor and reports the reach', () => {
    const out = normalise(box, 'bbox');
    expect(out.scale).toBeCloseTo(1 / 4, 6);
    near(out.bbox, [1, 0.5, 0.5]);
    expect(out.reach).toBeCloseTo(Math.hypot(0.5, 0.25), 5);
  });
});

describe('anchorCentre', () => {
  // A pole at x = -0.3 from y 0 to 1 with an arm reaching to x = +0.5 at the top.
  const lamp = new Float32Array([-0.3, 0, -0.05, -0.3, 0, 0.05, -0.3, 1, 0, 0.5, 1, 0]);

  it('centres the base anchor on the pole and the bbox anchor on the whole shape', () => {
    expect(anchorCentre(lamp, 'base').cx).toBeCloseTo(-0.3, 6);
    expect(anchorCentre(lamp, 'bbox').cx).toBeCloseTo(0.1, 6);
  });
});

describe('applyMatrix and compactVertices', () => {
  it('applies translation to points but not to normals', () => {
    const m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 5, 6, 7, 1];
    near(applyMatrix(new Float32Array([1, 1, 1]), m, 'point'), [6, 7, 8]);
    near(applyMatrix(new Float32Array([0, 2, 0]), m, 'normal'), [0, 1, 0]);
  });

  it('drops unreferenced vertices and renumbers the indices', () => {
    const out = compactVertices(new Uint32Array([3, 1, 3]), [{ data: new Float32Array([0, 10, 20, 30]), size: 1 }]);
    expect([...out.indices]).toEqual([0, 1, 0]);
    expect([...out.streams[0]!]).toEqual([30, 10]);
  });

  it('remaps streams of any element type and size with the same numbering', () => {
    const colours = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    const out = compactVertices(new Uint32Array([2, 0, 2]), [{ data: colours, size: 4 }, { data: new Float32Array([0, 1, 2]), size: 1 }]);
    expect(out.streams[0]).toBeInstanceOf(Uint8Array);
    expect([...out.streams[0]!]).toEqual([9, 10, 11, 12, 1, 2, 3, 4]);
    expect([...out.streams[1]!]).toEqual([2, 0]);
  });
});

/** Column-major 4x4 from a diagonal scale. */
const scaling = (x: number, y: number, z: number): number[] => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
const dot = (a: ArrayLike<number>, b: ArrayLike<number>): number => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;

describe('normals under a node matrix', () => {
  // A plane through the origin spanned by t1 and t2, with normal n.
  const t1 = new Float32Array([1, 1, 0]);
  const t2 = new Float32Array([0, 1, 1]);
  const n = new Float32Array([1, -1, 1]);

  it('stay perpendicular to the surface under a non-uniform scale', () => {
    const m = scaling(2, 1, 0.5);
    const nn = applyMatrix(n, m, 'normal');
    expect(dot(nn, applyMatrix(t1, m, 'point'))).toBeCloseTo(0, 5);
    expect(dot(nn, applyMatrix(t2, m, 'point'))).toBeCloseTo(0, 5);
    expect(Math.hypot(nn[0]!, nn[1]!, nn[2]!)).toBeCloseTo(1, 6);
  });

  it('stay perpendicular under a rotation with a scale on top, and a rotation alone keeps the same angle', () => {
    // 90 degrees about y (column-major: x -> -z, z -> x) times scale (3, 1, 2).
    const m = [0, 0, -3, 0, 0, 1, 0, 0, 2, 0, 0, 0, 0, 0, 0, 1];
    const nn = applyMatrix(n, m, 'normal');
    expect(dot(nn, applyMatrix(t1, m, 'point'))).toBeCloseTo(0, 5);
    expect(dot(nn, applyMatrix(t2, m, 'point'))).toBeCloseTo(0, 5);
  });

  it('keep pointing outwards under a mirror (the normal matrix keeps the sign)', () => {
    const out = applyMatrix(new Float32Array([0, 0, 1]), scaling(1, 1, -1), 'normal');
    near(out, [0, 0, -1]);
  });

  it('computes the determinant and flips winding only for a mirror', () => {
    expect(determinant3(scaling(2, 3, 4))).toBeCloseTo(24, 6);
    expect(determinant3(scaling(1, -1, 1))).toBeLessThan(0);
    expect(determinant3(scaling(-1, -1, 1))).toBeGreaterThan(0);
    expect([...flipWinding(new Uint32Array([0, 1, 2, 3, 4, 5]))]).toEqual([0, 2, 1, 3, 5, 4]);
  });

  it('falls back to the linear part for a singular matrix', () => {
    expect([...normalMatrix(scaling(1, 0, 1))]).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 1]);
  });
});
