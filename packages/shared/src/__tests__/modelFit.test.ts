import { describe, expect, it } from 'vitest';
import { type PropDef } from '../manifest.js';
import { type BoxSize, fillRatio, fitScale, hullSize, isFitMode } from '../modelFit.js';

function def(over: Partial<PropDef> & Pick<PropDef, 'id' | 'shape' | 'footprintRadius' | 'height'>): PropDef {
  return { class: 'medium', points: 1, color: '#fff', ...over };
}

const CAR = def({ id: 'car', shape: 'box', footprintRadius: 1.5, halfDepth: 0.75, height: 1.4 });
const LAMP = def({ id: 'lamp', shape: 'cylinder', footprintRadius: 0.25, height: 3.2 });
const SQUARE = def({ id: 'sq', shape: 'box', footprintRadius: 1.8, height: 4 });

describe('hullSize', () => {
  it('uses the half depth of a box hull', () => {
    expect(hullSize(CAR)).toEqual({ w: 3, h: 1.4, d: 1.5 });
  });

  it('is the square bounding box of a cylinder', () => {
    expect(hullSize(LAMP)).toEqual({ w: 0.5, h: 3.2, d: 0.5 });
  });

  it('is square for a box without half depth', () => {
    expect(hullSize(SQUARE)).toEqual({ w: 3.6, h: 4, d: 3.6 });
  });
});

describe('fitScale', () => {
  it('contains a long low model by its widest axis ratio', () => {
    expect(fitScale({ w: 1, h: 0.4, d: 0.5 }, hullSize(CAR), 'contain')).toBeCloseTo(3);
  });

  it('contains a slender model by its tightest axis', () => {
    expect(fitScale({ w: 1, h: 0.99, d: 1 }, hullSize(LAMP), 'contain')).toBeCloseTo(0.5);
  });

  it('scales to the hull height in height mode', () => {
    expect(fitScale({ w: 0.475, h: 0.988, d: 0.3 }, hullSize(LAMP), 'height')).toBeCloseTo(3.2 / 0.988);
  });

  it.each([0, -1, NaN, Infinity])('is 0 for a degenerate model size %s', (bad) => {
    const hull = hullSize(CAR);
    for (const model of [{ w: bad, h: 1, d: 1 }, { w: 1, h: bad, d: 1 }, { w: 1, h: 1, d: bad }]) {
      expect(fitScale(model, hull, 'contain')).toBe(0);
      expect(fitScale(model, hull, 'height')).toBe(0);
    }
  });

  it.each([0, -1, NaN, Infinity])('is 0 for a degenerate hull size %s', (bad) => {
    const model: BoxSize = { w: 1, h: 1, d: 1 };
    expect(fitScale(model, { w: bad, h: 1, d: 1 }, 'contain')).toBe(0);
    expect(fitScale(model, { w: 1, h: 1, d: bad }, 'height')).toBe(0);
  });
});

describe('fillRatio', () => {
  it('is the loosest axis for a contain fit', () => {
    expect(fillRatio({ w: 1, h: 0.4, d: 0.5 }, hullSize(CAR), 'contain')).toBeCloseTo(1.2 / 1.4);
  });

  it('is 1 when every axis binds', () => {
    expect(fillRatio({ w: 3, h: 1.4, d: 1.5 }, hullSize(CAR), 'contain')).toBeCloseTo(1);
  });

  it('is the minimum over the three axes in height mode', () => {
    const model: BoxSize = { w: 0.475, h: 0.988, d: 0.3 };
    const hull = hullSize(LAMP);
    const s = 3.2 / 0.988;
    const expected = Math.min((s * 0.475) / 0.5, 1, (s * 0.3) / 0.5);
    expect(fillRatio(model, hull, 'height')).toBeCloseTo(expected);
  });

  it('is 0, never NaN, for degenerate sizes', () => {
    expect(fillRatio({ w: 0, h: 1, d: 1 }, hullSize(CAR), 'contain')).toBe(0);
    expect(fillRatio({ w: 1, h: 1, d: 1 }, { w: NaN, h: 1, d: 1 }, 'height')).toBe(0);
  });
});

describe('isFitMode', () => {
  it('accepts contain and height only', () => {
    expect(isFitMode('contain')).toBe(true);
    expect(isFitMode('height')).toBe(true);
    expect(isFitMode('stretch')).toBe(false);
    expect(isFitMode('')).toBe(false);
    expect(isFitMode(undefined)).toBe(false);
  });
});
