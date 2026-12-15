import { describe, expect, it } from 'vitest';
import type { PropDef } from '../manifest.js';
import {
  type BodyDims,
  type PhaseInput,
  type Quat,
  dimsFor,
  lowestPointY,
  nextPhase,
  scoreDepth,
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
      topple: true, points: 2, color: '#fff', spawnCount: 1, maxInstances: 1,
    };
    expect(dimsFor(def)).toEqual({ shape: 'cone', halfWidth: 0.4, halfHeight: 0.5 });
  });
});
