import { describe, expect, it } from 'vitest';
import { type PropDef, type PropPart, hullEncloses, hullHalfDepth, partsOf } from '../manifest.js';
import { dimsFor, lowestPointY } from '../swallowRules.js';

const ID = { x: 0, y: 0, z: 0, w: 1 };
const S = Math.SQRT1_2;
const AT = (x: number, y: number, z = 0) => ({ x, y, z });

function def(over: Partial<PropDef>): PropDef {
  return { id: 'x', shape: 'box', class: 'large', footprintRadius: 1, height: 1, points: 1, color: '#fff', spawnCount: 1, maxInstances: 1, ...over };
}

const body: PropPart = { shape: 'box', halfX: 1.5, halfZ: 0.75, height: 0.8, offset: AT(0, -0.3), color: '#d1495b' };
const cabin: PropPart = { shape: 'box', halfX: 0.8, halfZ: 0.65, height: 0.6, offset: AT(-0.2, 0.4), color: '#2e3440' };
const trunk: PropPart = { shape: 'cylinder', halfX: 0.25, height: 1.6, offset: AT(0, -1.2), color: '#7a5230' };
const crown: PropPart = { shape: 'cone', halfX: 1.4, height: 2.4, offset: AT(0, 0.8), color: '#2f7d3b' };

const CAR = def({ shape: 'box', footprintRadius: 1.5, halfDepth: 0.75, height: 1.4, parts: [body, cabin] });
const TREE = def({ shape: 'cylinder', footprintRadius: 1.4, height: 4, parts: [trunk, crown] });
const withParts = (base: PropDef, parts: PropPart[]): PropDef => ({ ...base, parts });

describe('partsOf and hullHalfDepth', () => {
  it('uses the half depth for a box and the footprint radius for anything round', () => {
    expect(hullHalfDepth(CAR)).toBe(0.75);
    expect(hullHalfDepth(def({ shape: 'box', footprintRadius: 1 }))).toBe(1);
    expect(hullHalfDepth(def({ shape: 'cylinder', footprintRadius: 0.5, halfDepth: 3 }))).toBe(0.5);
  });

  it('returns the parts, or one part equal to the hull in the def colour', () => {
    expect(partsOf(CAR)).toEqual([body, cabin]);
    expect(partsOf(def({ footprintRadius: 1, height: 2, color: '#123456' }))).toEqual([
      { shape: 'box', halfX: 1, halfZ: 1, height: 2, offset: AT(0, 0, 0), color: '#123456' },
    ]);
    expect(partsOf(def({ parts: [] }))).toHaveLength(1);
  });
});

describe('hullEncloses', () => {
  it('holds for a def without parts, the car and the tree', () => {
    expect(hullEncloses(def({}))).toBe(true);
    expect(hullEncloses(def({ shape: 'cone', footprintRadius: 0.4, height: 1 }))).toBe(true);
    expect(hullEncloses(CAR)).toBe(true);
    expect(hullEncloses(TREE)).toBe(true);
  });

  it('fails when a part sticks out horizontally past the hull', () => {
    expect(hullEncloses(withParts(CAR, [{ ...body, offset: AT(0.1, -0.3) }, cabin]))).toBe(false);
    expect(hullEncloses(withParts(CAR, [{ ...body, halfZ: 0.8 }, cabin]))).toBe(false);
    expect(hullEncloses(withParts(TREE, [trunk, { ...crown, offset: AT(0.1, 0.8) }]))).toBe(false);
    expect(hullEncloses(withParts(TREE, [{ ...trunk, offset: AT(1.3, -1.2) }, crown]))).toBe(false);
  });

  it('fails when a part rises above the hull top', () => {
    expect(hullEncloses(withParts(CAR, [body, { ...cabin, offset: AT(-0.2, 0.5) }]))).toBe(false);
  });

  it('fails when no part reaches the hull bottom, so the prop would float', () => {
    expect(hullEncloses(withParts(CAR, [{ ...body, offset: AT(0, -0.2) }, cabin]))).toBe(false);
    expect(hullEncloses(withParts(CAR, [{ ...body, collider: false }, cabin]))).toBe(false);
  });

  it('fails for a part with a non-finite or non-positive size or offset', () => {
    expect(hullEncloses(withParts(CAR, [{ ...body, halfX: NaN }, cabin]))).toBe(false);
    expect(hullEncloses(withParts(CAR, [{ ...body, height: 0 }, cabin]))).toBe(false);
    expect(hullEncloses(withParts(CAR, [{ ...body, halfZ: -0.5 }, cabin]))).toBe(false);
    expect(hullEncloses(withParts(CAR, [{ ...body, offset: AT(0, Infinity) }, cabin]))).toBe(false);
  });

  it('fails when no part is a collider or when there are more than three parts', () => {
    expect(hullEncloses(withParts(CAR, [{ ...body, collider: false }, { ...cabin, collider: false }]))).toBe(false);
    expect(hullEncloses(withParts(CAR, [body, cabin, cabin, cabin]))).toBe(false);
  });

  it('accepts a visual-only part inside the hull', () => {
    expect(hullEncloses(withParts(CAR, [body, { ...cabin, collider: false }]))).toBe(true);
  });
});

describe('a tipped tree', () => {
  it('has its lowest point at the crown base, 0.6, when tipped flat at centre height 2', () => {
    const dims = dimsFor(TREE);
    expect(lowestPointY(dims, 2, ID)).toBeCloseTo(0, 9);
    expect(lowestPointY(dims, 2, { x: 0, y: 0, z: S, w: S })).toBeCloseTo(0.6, 9);
  });
});
