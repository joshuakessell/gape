import { describe, expect, it } from 'vitest';
import { anchorCentre, applyMatrix, compactVertices, normalise, rotateYaw } from '../geometry.js';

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
});
