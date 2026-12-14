// Touch-stick math. Screen vectors reuse Vec2 with x = screen right and
// z = screen down, in CSS pixels; ground vectors are the usual xz plane.
import type { Vec2 } from './vec2.js';
import { add, len, normalize, scale } from './vec2.js';

/** Camera yaw (around y) and pitch (down from horizontal), in radians. */
export interface CameraAngles {
  yaw: number;
  pitch: number;
}

const ZERO: Vec2 = { x: 0, z: 0 };

/** Angles of a camera sitting at this offset from the point it looks at. */
export function anglesFromOffset(dx: number, dy: number, dz: number): CameraAngles {
  return { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}

/** Knob offset limited to maxRadius; a non-finite delta counts as no drag. */
export function clampStick(delta: Vec2, maxRadius: number): Vec2 {
  if (!Number.isFinite(delta.x) || !Number.isFinite(delta.z)) return { ...ZERO };
  const l = len(delta);
  return l <= maxRadius ? delta : scale(normalize(delta), maxRadius);
}

/** Digital stick: zero inside the dead zone, a unit screen direction beyond it. */
export function stickDirection(delta: Vec2, deadZone: number): Vec2 {
  if (!(len(delta) >= deadZone)) return { ...ZERO };
  return normalize(delta);
}

/** Unit ground direction that moves on screen the way the thumb moved (pitch-compensated). */
export function screenToGround(screen: Vec2, angles: CameraAngles): Vec2 {
  const forward: Vec2 = { x: -Math.sin(angles.yaw), z: -Math.cos(angles.yaw) };
  const right: Vec2 = { x: Math.cos(angles.yaw), z: -Math.sin(angles.yaw) };
  const ground = add(scale(right, screen.x), scale(forward, -screen.z / Math.sin(angles.pitch)));
  return normalize(ground);
}
