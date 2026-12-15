import { type Vec2, anglesFromOffset, clampStick, screenToGround, stickDirection } from '@gape/shared';
import { CAMERA_OFFSET } from '../scene/cameraConfig';

/** Stick geometry in CSS pixels (not scaled by device pixel ratio). */
export const STICK = { deadZone: 8, maxRadius: 56 } as const;

/** Current stick ground direction, read by the game loop each frame. */
export const stick: { dir: Vec2 } = { dir: { x: 0, z: 0 } };

export const CAMERA_ANGLES = anglesFromOffset(CAMERA_OFFSET.x, CAMERA_OFFSET.y, CAMERA_OFFSET.z);

/** Turn a drag from the ring centre into a ground direction; returns the knob offset. */
export function setStickFromDrag(dx: number, dy: number): Vec2 {
  const knob = clampStick({ x: dx, z: dy }, STICK.maxRadius);
  stick.dir = screenToGround(stickDirection(knob, STICK.deadZone), CAMERA_ANGLES);
  return knob;
}

/** Release the stick so the hole stops. */
export function clearStick(): void {
  stick.dir = { x: 0, z: 0 };
}
