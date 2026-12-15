import type { HoleCore } from '@gape/shared';
import { type Camera, Vector3 } from 'three';

/** Pixels between a chip's bottom edge and the top of its rival's rim (UI-SPEC --sp-2). */
export const CHIP_GAP = 8;

/** Pixels below the safe top that a chip never rises above: it stays under the HUD rows and bar. */
export const HUD_CLEARANCE = 96;

/** Everything the placement needs besides the camera and the hole: the screen, its safe insets and the chip's size, all in CSS pixels. */
export interface ChipViewport {
  width: number;
  height: number;
  safeTop: number;
  safeRight: number;
  safeBottom: number;
  safeLeft: number;
  chipWidth: number;
  chipHeight: number;
}

/** Where a chip's bottom centre goes, in CSS pixels from the top left, and whether it shows at all. */
export interface ChipPlacement {
  visible: boolean;
  x: number;
  y: number;
}

/** The rim's on-screen extent plus where the centre lands. */
interface RimBox {
  cx: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const RIM_STEPS = 8;
const scratch = new Vector3();
const box: RimBox = { cx: 0, minX: 0, maxX: 0, minY: 0, maxY: 0 };

/** A ground point in normalised device coordinates (scratch vector, valid until the next call). */
function ground(camera: Camera, x: number, z: number): Vector3 {
  return scratch.set(x, 0, z).project(camera);
}

const pixelX = (ndc: number, width: number): number => ((ndc + 1) / 2) * width;
const pixelY = (ndc: number, height: number): number => ((1 - ndc) / 2) * height;

/**
 * Project the centre and eight ground points on the rim at 45 degree steps. For this iso camera
 * (+x, +z) the ground directions of screen-up and screen-right are both multiples of 45 degrees, so
 * the smallest y is exactly the rim top and the box is exactly the rim's extent (RESEARCH Pitfall 11).
 */
function projectRim(camera: Camera, hole: HoleCore, viewport: ChipViewport): RimBox {
  const { pos, growth } = hole;
  box.cx = pixelX(ground(camera, pos.x, pos.z).x, viewport.width);
  box.minX = box.minY = Infinity;
  box.maxX = box.maxY = -Infinity;
  for (let k = 0; k < RIM_STEPS; k++) {
    const a = (k / RIM_STEPS) * Math.PI * 2;
    const p = ground(camera, pos.x + Math.cos(a) * growth.radius, pos.z + Math.sin(a) * growth.radius);
    const x = pixelX(p.x, viewport.width);
    const y = pixelY(p.y, viewport.height);
    box.minX = Math.min(box.minX, x);
    box.maxX = Math.max(box.maxX, x);
    box.minY = Math.min(box.minY, y);
    box.maxY = Math.max(box.maxY, y);
  }
  return box;
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** A chip shows only while at least this fraction of its rim's box is on screen; below that it labels nothing visible. */
export const MIN_RIM_ON_SCREEN = 0.3;

/** The fraction (0..1) of the rim's box that lies on screen. */
function onScreenFraction(rim: RimBox, viewport: ChipViewport): number {
  const w = Math.min(rim.maxX, viewport.width) - Math.max(rim.minX, 0);
  const h = Math.min(rim.maxY, viewport.height) - Math.max(rim.minY, 0);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / ((rim.maxX - rim.minX) * (rim.maxY - rim.minY));
}

/**
 * Where a rival's name chip goes: centred on the hole, its bottom CHIP_GAP above the rim top, clamped
 * inside the safe rectangle (below the HUD) while at least MIN_RIM_ON_SCREEN of the rim is on screen, hidden below that.
 */
export function projectChip(camera: Camera, hole: HoleCore, viewport: ChipViewport): ChipPlacement {
  const rim = projectRim(camera, hole, viewport);
  const halfW = viewport.chipWidth / 2;
  const x = clamp(rim.cx, viewport.safeLeft + halfW, viewport.width - viewport.safeRight - halfW);
  const top = viewport.safeTop + HUD_CLEARANCE + viewport.chipHeight;
  const y = clamp(rim.minY - CHIP_GAP, top, viewport.height - viewport.safeBottom);
  return { visible: onScreenFraction(rim, viewport) >= MIN_RIM_ON_SCREEN, x, y };
}
