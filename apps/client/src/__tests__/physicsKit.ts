// Test helpers for the node physics integration tests (not a test file itself).
import { type BodyDims, dimsFor, lowestPointY } from '@gape/shared';
import { MANIFEST } from '../content/manifest';
import { POSE_STRIDE, placedProps, poses } from '../game/propsRuntime';
import { ensurePhysics } from '../game/physicsBoot';
import type { HoleView } from '../physics/propBodies';
import { bodyVelocityY, isolate } from '../physics/debug';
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

/** The hole view for "away from everything": placement keeps the start point clear, so a hole parked here touches no prop. */
export const AWAY = { x: 0, z: 0, radius: 1.5, tier: 0 } as const;

/**
 * The rank-th most isolated prop of an archetype, with every other prop within 6 units cleared
 * (disabled and gone without points; resetGame restores them). Throws when there is no such prop.
 */
export function isolated(defId: string, rank = 0) {
  const subject = byIsolation(defId)[rank];
  if (!subject) throw new Error(`no placed prop for ${defId} at isolation rank ${rank}`);
  isolate(subject.uid);
  return subject;
}

/** A hole view for the helpers: the id defaults to 0 (the player) and dt to one 60 Hz frame. */
export type KitView = Omit<HoleView, 'dt' | 'id'> & { id?: number; dt?: number };

/** Step the world n frames with the hole at view; returns the summed points. */
export function frames(n: number, view: KitView): number {
  return framesMulti(n, [view]).reduce((sum, points) => sum + points, 0);
}

/** Step the world n frames with several holes (each view's id picks its hole); returns the points each id scored in total. */
export function framesMulti(n: number, views: readonly KitView[]): number[] {
  const totals: number[] = [];
  const full = views.map((v) => ({ id: 0, dt: FRAME, ...v }));
  for (let i = 0; i < n; i++) {
    stepPhysics(full).forEach((points, id) => {
      totals[id] = (totals[id] ?? 0) + points;
    });
  }
  return totals;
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
