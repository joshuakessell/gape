import { describe, expect, it } from 'vitest';
import type { PropDef } from '../manifest.js';
import {
  type BodyDims,
  type PhaseInput,
  type Quat,
  carryWeight,
  clampPitVy,
  dimsFor,
  horizontalScale,
  isCommitted,
  lowestPointY,
  nextPhase,
  resists,
  scoreDepth,
  shouldRetire,
  wobbleLever,
  wobbleSide,
} from '../swallowRules.js';

const S = Math.SQRT1_2;
const ID: Quat = { x: 0, y: 0, z: 0, w: 1 };
const aboutX = (deg: number): Quat => ({ x: Math.sin((deg * Math.PI) / 360), y: 0, z: 0, w: Math.cos((deg * Math.PI) / 360) });
const ABOUT_Z_90: Quat = { x: 0, y: 0, z: S, w: S };

const BOX: BodyDims = { shape: 'box', halfWidth: 1, halfHeight: 0.9 };
const CYL: BodyDims = { shape: 'cylinder', halfWidth: 0.55, halfHeight: 0.55 };
const CONE: BodyDims = { shape: 'cone', halfWidth: 0.4, halfHeight: 0.5 };

function input(over: Partial<PhaseInput>): PhaseInput {
  return { phase: 'rest', classAllowed: true, dist: 1, holeRadius: 1.5, lowestY: 0, ...over };
}

describe('nextPhase', () => {
  it('moves a rest prop into the pit only when its centre is strictly inside the opening', () => {
    expect(nextPhase(input({ dist: 1.0 }))).toBe('pit');
    expect(nextPhase(input({ dist: 1.5 }))).toBe('rest');
    expect(nextPhase(input({ dist: 0, classAllowed: false }))).toBe('rest');
  });

  it('keeps a pit prop in the pit until it is clear of the opening and not below ground', () => {
    const pit = { phase: 'pit' as const };
    expect(nextPhase(input({ ...pit, dist: 1.6 }))).toBe('pit');
    expect(nextPhase(input({ ...pit, dist: 1.8, lowestY: -0.1 }))).toBe('pit');
    expect(nextPhase(input({ ...pit, dist: 1.8, lowestY: -0.05 }))).toBe('rest');
    expect(nextPhase(input({ ...pit, dist: 1.8, lowestY: 0 }))).toBe('rest');
  });
});

describe('lowestPointY', () => {
  it('reads zero for a box standing or lying on the ground', () => {
    expect(lowestPointY(BOX, 0.9, ID)).toBeCloseTo(0, 6);
    expect(lowestPointY(BOX, 1, ABOUT_Z_90)).toBeCloseTo(0, 6);
  });

  it('reads zero for a cylinder standing or lying on the ground', () => {
    expect(lowestPointY(CYL, 0.55, ID)).toBeCloseTo(0, 6);
    expect(lowestPointY(CYL, 0.55, aboutX(90))).toBeCloseTo(0, 6);
  });

  it('reads zero for a cone upright, upside down and lying on its slant', () => {
    expect(lowestPointY(CONE, 0.5, ID)).toBeCloseTo(0, 6);
    expect(lowestPointY(CONE, 0.5, aboutX(180))).toBeCloseTo(0, 6);
    expect(lowestPointY(CONE, 0.4, aboutX(90))).toBeCloseTo(0, 6);
  });
});

describe('scoreDepth and dimsFor', () => {
  it('scores below the depth at which no orientation leaves any part above ground', () => {
    expect(scoreDepth(1, 0.9)).toBe(-(Math.hypot(1, 0.9) + 0.1));
  });

  it('derives half extents from a prop definition', () => {
    const def: PropDef = {
      id: 'cone', shape: 'cone', class: 'small', footprintRadius: 0.4, height: 1,
      points: 2, color: '#fff', spawnCount: 1, maxInstances: 1,
    };
    expect(dimsFor(def)).toEqual({ shape: 'cone', halfWidth: 0.4, halfHeight: 0.5 });
  });
});

describe('resists', () => {
  it('is true only for a resting prop the stage does not allow, with its centre over the opening', () => {
    expect(resists(input({ classAllowed: false }))).toBe(true);
    expect(resists(input({ classAllowed: true }))).toBe(false);
    expect(resists(input({ classAllowed: false, dist: 1.5 }))).toBe(false);
    expect(resists(input({ classAllowed: false, phase: 'pit' }))).toBe(false);
  });
});

describe('wobbleSide', () => {
  it('kicks on the first resisting frame and then at every period boundary, alternating sides', () => {
    expect(wobbleSide(0, 1 / 60, 0.16)).toBe(1);
    expect(wobbleSide(0.05, 0.06, 0.16)).toBe(0);
    expect(wobbleSide(0.15, 0.17, 0.16)).toBe(-1);
    expect(wobbleSide(0.31, 0.33, 0.16)).toBe(1);
  });
});

describe('wobbleLever', () => {
  it('is 0.8 of the half width, never less than 0.8 of 0.5', () => {
    expect(wobbleLever(0.25)).toBe(0.8 * 0.5);
    expect(wobbleLever(1.8)).toBe(0.8 * 1.8);
  });
});

describe('pit control rules', () => {
  it('clamps only the upward speed', () => {
    expect(clampPitVy(5)).toBe(3);
    expect(clampPitVy(-10)).toBe(-10);
  });

  it('scales a horizontal speed down to the max and leaves slower ones alone', () => {
    expect(horizontalScale(20, 0, 14)).toBeCloseTo(0.7, 6);
    expect(horizontalScale(3, 4, 14)).toBe(1);
    expect(horizontalScale(0, 0, 14)).toBe(1);
  });

  it('calls a prop committed only when its lowest point is below -0.05', () => {
    expect(isCommitted(-0.06)).toBe(true);
    expect(isCommitted(-0.05)).toBe(false);
    expect(isCommitted(0)).toBe(false);
  });

  it('retires non-finite, lost and stuck bodies only', () => {
    expect(shouldRetire(NaN, 0)).toBe(true);
    expect(shouldRetire(-21, 0)).toBe(true);
    expect(shouldRetire(-1, 4.1)).toBe(true);
    expect(shouldRetire(-1, 3.9)).toBe(false);
    expect(shouldRetire(0.5, 0)).toBe(false);
  });

  it('carries in proportion to the hole speed, fully from 4 u/s', () => {
    expect(carryWeight(0)).toBe(0);
    expect(carryWeight(2)).toBe(0.5);
    expect(carryWeight(12)).toBe(1);
    expect(carryWeight(-1)).toBe(0);
  });
});
