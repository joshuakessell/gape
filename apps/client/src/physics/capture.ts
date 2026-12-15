// Per-prop decisions across every hole. A prop's pose is read from its body once per call and only the
// distance and the class gate change per hole, so more holes cost arithmetic, not engine reads.
import { type PhaseInput, type PropPhase, lowestPointY, nextPhase, resists, stageAllows } from '@gape/shared';
import { propPhases } from '../game/propsRuntime';
import type { HoleView, PropBodies } from './propBodies';

/** The parts of one prop's pose the rules read; reused so a frame allocates nothing here. */
const seen = { x: 0, z: 0, lowestY: 0 };

function readPose(pb: PropBodies, uid: number): void {
  const body = pb.bodies[uid]!;
  const t = body.translation();
  seen.x = t.x;
  seen.z = t.z;
  seen.lowestY = lowestPointY(pb.dims[uid]!, t.y, body.rotation());
}

// The rule input for the pose last read, as this prop's current phase sees one hole.
function inputFor(pb: PropBodies, uid: number, view: HoleView): PhaseInput {
  const phase = propPhases.get(uid) === 'pit' ? 'pit' : 'rest';
  const classAllowed = stageAllows(view.tier, pb.defs[uid]!.class);
  return { phase, classAllowed, dist: Math.hypot(seen.x - view.x, seen.z - view.z), holeRadius: view.radius, lowestY: seen.lowestY };
}

/** What this frame's rules say about a live prop against one hole: the phase it moves to and whether it is a too-big prop under the hole. */
export function phaseDecision(pb: PropBodies, uid: number, view: HoleView): { next: PropPhase; resists: boolean } {
  readPose(pb, uid);
  const input = inputFor(pb, uid, view);
  return { next: nextPhase(input), resists: resists(input) };
}

/**
 * The hole a resting prop falls into: among the holes whose rules say pit, the one whose centre is
 * nearest the prop, the lower id on an exact tie (a dead heat goes to the player). Null when none takes it.
 */
export function capturingView(pb: PropBodies, uid: number, views: readonly HoleView[]): HoleView | null {
  readPose(pb, uid);
  let best: HoleView | null = null;
  let bestDist = Infinity;
  for (const view of views) {
    const input = inputFor(pb, uid, view);
    if (nextPhase(input) !== 'pit') continue;
    if (input.dist < bestDist || (input.dist === bestDist && view.id < best!.id)) {
      best = view;
      bestDist = input.dist;
    }
  }
  return best;
}

/** The view with this hole id, or null when that hole has no view this frame. */
export function ownerView(views: readonly HoleView[], id: number): HoleView | null {
  for (const view of views) {
    if (view.id === id) return view;
  }
  return null;
}

/** True when a resting prop is a too-big prop under any hole (it wobbles). */
export function resistsUnderAny(pb: PropBodies, uid: number, views: readonly HoleView[]): boolean {
  readPose(pb, uid);
  return views.some((view) => resists(inputFor(pb, uid, view)));
}
