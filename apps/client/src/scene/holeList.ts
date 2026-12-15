import { MAX_HOLES } from '@gape/shared';
import { Color } from 'three';
import { allHoles } from '../game/holes';
import { stageFx } from '../game/stageFx';
import { PLAYER_ID } from '../holeState';
import { RIM_COLOR } from './holeShader';

/** One hole as drawn this frame: where, how big, its rim colour and its stage-up pulse. */
export interface HoleDraw {
  id: string;
  x: number;
  z: number;
  radius: number;
  pulse: number;
  rim: Color;
}

const rimCache = new Map<string, Color>();

/** One shared Color per hex, so nothing allocates per frame. */
function rimColor(hex: string): Color {
  let color = rimCache.get(hex);
  if (!color) {
    color = new Color(hex);
    rimCache.set(hex, color);
  }
  return color;
}

/** A reusable list with a slot for every hole the shader can draw. */
export function makeHoleList(): HoleDraw[] {
  return Array.from({ length: MAX_HOLES }, () => ({ id: '', x: 0, z: 0, radius: 0, pulse: 0, rim: rimColor(RIM_COLOR) }));
}

const before = (a: HoleDraw, b: HoleDraw): boolean => a.radius < b.radius || (a.radius === b.radius && a.id < b.id);

/** Slide the entry at index n down to its place in ascending order (radius, then id). */
function sinkInto(out: HoleDraw[], n: number): void {
  for (let k = n; k > 0; k--) {
    const [a, b] = [out[k], out[k - 1]];
    if (!a || !b || !before(a, b)) return;
    out[k] = b;
    out[k - 1] = a;
  }
}

/**
 * Write the alive holes into the list, smallest radius first (so a bigger hole is painted last and wins any
 * overlap), at most MAX_HOLES. Returns how many were written. Nothing is allocated.
 */
export function fillHoleList(out: HoleDraw[]): number {
  let n = 0;
  for (const hole of allHoles()) {
    const slot = out[n];
    if (!hole.alive || !slot) continue;
    const isPlayer = hole.id === PLAYER_ID;
    slot.id = hole.id;
    slot.x = hole.pos.x;
    slot.z = hole.pos.z;
    slot.radius = hole.growth.radius;
    slot.pulse = isPlayer ? stageFx.pulse : 0;
    slot.rim = rimColor(isPlayer ? RIM_COLOR : (hole.color ?? '#ffffff'));
    sinkInto(out, n);
    n += 1;
  }
  return n;
}
