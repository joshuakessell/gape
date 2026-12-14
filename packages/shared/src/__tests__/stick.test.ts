import { describe, expect, it } from 'vitest';
import { anglesFromOffset, clampStick, screenToGround, stickDirection } from '../stick.js';

const angles = anglesFromOffset(18, 26, 18);
const R = Math.SQRT1_2;

function expectDir(screen: { x: number; z: number }, x: number, z: number): void {
  const g = screenToGround(screen, angles);
  expect(g.x).toBeCloseTo(x, 3);
  expect(g.z).toBeCloseTo(z, 3);
}

describe('anglesFromOffset', () => {
  it('reads yaw and pitch off the iso camera offset', () => {
    expect(angles.yaw).toBe(Math.PI / 4);
    expect(Math.sin(angles.pitch)).toBeCloseTo(0.7145, 4);
  });
});

describe('screenToGround', () => {
  it('maps the four drag directions onto the ground as seen on screen', () => {
    expectDir({ x: 0, z: -1 }, -R, -R);
    expectDir({ x: 1, z: 0 }, R, -R);
    expectDir({ x: 0, z: 1 }, R, R);
    expectDir({ x: -1, z: 0 }, -R, R);
  });

  it('keeps zero at zero', () => {
    expect(screenToGround({ x: 0, z: 0 }, angles)).toEqual({ x: 0, z: 0 });
  });
});

describe('clampStick', () => {
  it('limits knob travel to the max radius', () => {
    expect(clampStick({ x: 100, z: 0 }, 56)).toEqual({ x: 56, z: 0 });
    expect(clampStick({ x: 3, z: 4 }, 56)).toEqual({ x: 3, z: 4 });
  });

  it('treats a non-finite delta as no drag', () => {
    expect(clampStick({ x: NaN, z: 0 }, 56)).toEqual({ x: 0, z: 0 });
  });
});

describe('stickDirection', () => {
  it('is zero inside the dead zone and a unit vector beyond it', () => {
    expect(stickDirection({ x: 5, z: 0 }, 8)).toEqual({ x: 0, z: 0 });
    expect(stickDirection({ x: 8, z: 0 }, 8)).toEqual({ x: 1, z: 0 });
    expect(stickDirection({ x: 0, z: -40 }, 8)).toEqual({ x: 0, z: -1 });
    expect(stickDirection({ x: NaN, z: 0 }, 8)).toEqual({ x: 0, z: 0 });
  });
});
