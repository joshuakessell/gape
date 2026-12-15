// Test helpers for the node physics integration tests (not a test file itself).
import { type BodyDims, dimsFor, lowestPointY } from '@gape/shared';
import { MANIFEST } from '../content/manifest';
import { POSE_STRIDE, placedProps, poses } from '../game/propsRuntime';
import { ensurePhysics } from '../game/physicsBoot';
import type { HoleView } from '../physics/propBodies';
import { bodyVelocityY } from '../physics/debug';
import { stepPhysics } from '../physics/world';

const FRAME = 1 / 60;

/** Load the engine and build the world; throws when it cannot. */
export async function bootPhysics(): Promise<void> {
  if (!(await ensurePhysics())) throw new Error('physics failed to boot');
}

/** Placed props of one archetype, most isolated first (largest distance to the nearest other prop). */
export function byIsolation(defId: string) {
  const nearest = (uid: number): number => {
    const a = placedProps[uid]!.pos;
    let best = Infinity;
    for (const o of placedProps) {
      if (o.uid !== uid) best = Math.min(best, Math.hypot(a.x - o.pos.x, a.z - o.pos.z));
    }
    return best;
  };
  return placedProps
    .filter((p) => p.defId === defId)
    .map((p) => ({ p, d: nearest(p.uid) }))
    .sort((a, b) => b.d - a.d)
    .map((e) => e.p);
}

/** Step the world n frames with the hole at view; returns the summed points. */
export function frames(n: number, view: Omit<HoleView, 'dt'> & { dt?: number }): number {
  let total = 0;
  for (let i = 0; i < n; i++) {
    for (const points of stepPhysics({ dt: FRAME, ...view })) total += points;
  }
  return total;
}

/** Body-centre height of a prop, from the pose buffer. */
export function poseY(uid: number): number {
  return poses[uid * POSE_STRIDE + 1]!;
}

/** Angle in degrees between a prop's up axis and world up. */
export function tiltDegrees(uid: number): number {
  const o = uid * POSE_STRIDE;
  const [x, z] = [poses[o + 3]!, poses[o + 5]!];
  const up = 1 - 2 * (x * x + z * z);
  return (Math.acos(Math.max(-1, Math.min(1, up))) * 180) / Math.PI;
}

function dimsOf(uid: number): BodyDims {
  return dimsFor(MANIFEST.props.find((d) => d.id === placedProps[uid]!.defId)!);
}

/** Lowest world y of a prop's shape, from the pose buffer. */
export function lowestY(uid: number): number {
  const o = uid * POSE_STRIDE;
  const q = { x: poses[o + 3]!, y: poses[o + 4]!, z: poses[o + 5]!, w: poses[o + 6]! };
  return lowestPointY(dimsOf(uid), poses[o + 1]!, q);
}

/** Vertical linear velocity of a prop's body. */
export function velY(uid: number): number {
  return bodyVelocityY(uid);
}
