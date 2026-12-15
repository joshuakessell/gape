// The active set: which props the per-frame loops must visit. A sleeping prop at rest whose
// centre is clear of the opening cannot change phase, start resisting or retire, so the phase and
// retire loops skip it and never read its body. The pose sync (syncPoses) and the fallen and pit
// loops still make a cheap per-body check each frame; only the expensive work follows the hole (PHY-03).
import { POSE_STRIDE, poses, propPhases } from '../game/propsRuntime';
import type { HoleView, PropBodies } from './propBodies';
import { wobbleT } from './wobble';

/** Extra distance beyond the opening before a prop counts as far; it only absorbs float noise. */
export const ACTIVE_MARGIN = 0.5;

let enabled = true;
let visited = 0;

/** Turn the skip off (every prop is visited) or back on; for tests that prove the counter measures the gate. */
export function setActiveSetEnabled(flag: boolean): void {
  enabled = flag;
}

/** Start counting a new frame's visits. */
export function beginVisits(): void {
  visited = 0;
}

/** Count one prop the frame's phase loop looked at. */
export function noteVisit(): void {
  visited += 1;
}

/** How many props the last stepped frame's phase loop visited. */
export function lastVisited(): number {
  return visited;
}

// At rest, asleep at its last sync and not wobbling; always false when the skip is off.
function isQuiet(pb: PropBodies, uid: number): boolean {
  if (!enabled) return false;
  return propPhases.get(uid) === 'rest' && pb.awake[uid] === 0 && wobbleT[uid] === 0;
}

// The prop's centre (read from the pose buffer, which holds a sleeping body's true place) is further
// from the hole than the opening plus the margin.
function isFarFrom(uid: number, view: HoleView): boolean {
  const o = uid * POSE_STRIDE;
  return Math.hypot(poses[o]! - view.x, poses[o + 2]! - view.z) > view.radius + ACTIVE_MARGIN;
}

/**
 * True when nothing about this prop can change this frame: quiet (see above) and clear of the hole's
 * opening plus the margin. Always false when the skip is off.
 */
export function isIdleFar(pb: PropBodies, uid: number, view: HoleView): boolean {
  return isQuiet(pb, uid) && isFarFrom(uid, view);
}

/** The same test against every hole: quiet and clear of all of them, so a prop near any hole stays active. */
export function isIdleFarAll(pb: PropBodies, uid: number, views: readonly HoleView[]): boolean {
  if (!isQuiet(pb, uid)) return false;
  for (const view of views) {
    if (!isFarFrom(uid, view)) return false;
  }
  return true;
}
