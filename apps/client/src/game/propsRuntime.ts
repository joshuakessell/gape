import type { CityProp, PropPhase } from '@gape/shared';
import { CITY } from '../content/city';
import { MANIFEST } from '../content/manifest';

/** The props in play: the generated city's props (deterministic, chunk-sorted, uid equals index). */
export const placedProps: readonly CityProp[] = CITY.props;

/** Per-prop phase, keyed by uid: on the ground, over the opening, or swallowed. */
export const propPhases = new Map<number, PropPhase>(placedProps.map((p): [number, PropPhase] => [p.uid, 'rest']));

function groupByDef(all: readonly CityProp[]): Map<string, CityProp[]> {
  const map = new Map<string, CityProp[]>();
  for (const p of all) {
    const list = map.get(p.defId) ?? [];
    list.push(p);
    map.set(p.defId, list);
  }
  return map;
}

/** Owner value of a prop that is not in any hole's pit. */
export const NO_OWNER = -1;

/**
 * Which hole each pit prop belongs to, by uid (hole id, or NO_OWNER). A typed array rather than a field
 * on the propPhases Map: culling and tests read that Map, and this is read every physics frame.
 */
export const propOwners = new Int8Array(placedProps.length).fill(NO_OWNER);

/** Hand every pit prop owned by one hole to another (a swallowed hole's pit goes to its swallower); returns how many moved. */
export function transferPitProps(from: number, to: number): number {
  let moved = 0;
  for (let uid = 0; uid < propOwners.length; uid++) {
    if (propOwners[uid] !== from) continue;
    propOwners[uid] = to;
    moved += 1;
  }
  return moved;
}

/** Placed props grouped by archetype, so each InstancedMesh owns its slice. */
export const propsByDef: Map<string, CityProp[]> = groupByDef(placedProps);

/** Numbers per prop in the pose buffer: x, y, z, then the rotation quaternion qx, qy, qz, qw. */
export const POSE_STRIDE = 7;

/** Body-centre poses by uid (offset uid * POSE_STRIDE); the renderer reads this, the engine writes it. */
export const poses = new Float32Array(POSE_STRIDE * placedProps.length);

/** Bumped whenever poses changed, so the renderer only rewrites matrices when needed. */
export const poseState = { version: 0 };

const DEF_HEIGHT = new Map(MANIFEST.props.map((d) => [d.id, d.height]));

/** Write every prop's seeded pose (upright, turned by its seeded yaw) into the buffer. */
export function seedPoses(): void {
  for (const p of placedProps) {
    const o = p.uid * POSE_STRIDE;
    poses[o] = p.pos.x;
    poses[o + 1] = (DEF_HEIGHT.get(p.defId) ?? 0) / 2;
    poses[o + 2] = p.pos.z;
    poses[o + 3] = 0;
    poses[o + 4] = Math.sin(p.rotationY / 2);
    poses[o + 5] = 0;
    poses[o + 6] = Math.cos(p.rotationY / 2);
  }
  poseState.version += 1;
}

seedPoses(); // the Title shows the city before the engine exists

/** A copy of the seeded poses, so a prop's displacement from its seeded pose can be told at any time. */
const seeded = poses.slice();

/** How far a prop's centre may drift from its seeded spot, in world units, before it counts as displaced. */
const DISPLACED_POS = 0.02;

/** How far a prop's rotation may differ from its seeded one before it counts as displaced: 1 minus |q . seed|, about 0.014 rad. */
const DISPLACED_TURN = 1e-4;

/**
 * True when a prop's current pose differs from its seeded pose (moved, tipped or turned). A displaced prop may
 * be somewhere its home chunk does not cover, so culling must not hide it by that chunk.
 */
export function isDisplaced(uid: number): boolean {
  const o = uid * POSE_STRIDE;
  let dot = 0;
  for (let k = 0; k < POSE_STRIDE; k++) {
    const [now, seed] = [poses[o + k]!, seeded[o + k]!];
    if (k < 3 && Math.abs(now - seed) > DISPLACED_POS) return true;
    if (k >= 3) dot += now * seed;
  }
  return 1 - Math.abs(dot) > DISPLACED_TURN;
}

/** Props swallowed so far; kept by markGone and resetProps so the round-end check never scans the city. */
let goneCount = 0;

/** Mark one prop swallowed (counted once, however often it is called). */
export function markGone(uid: number): void {
  if (propPhases.get(uid) !== 'gone') goneCount += 1;
  propPhases.set(uid, 'gone');
  poseState.version += 1; // redraw so the hidden instance shows
}

/** How many props are not yet swallowed. */
export function remaining(): number {
  return placedProps.length - goneCount;
}

/** True once every prop has been swallowed. */
export function allPropsGone(): boolean {
  return remaining() === 0;
}

/**
 * Return every prop to rest and reseed the pose buffer, in place. The Map and
 * placedProps stay the same: instanced meshes and propsByDef hold references.
 */
export function resetProps(): void {
  for (const uid of propPhases.keys()) propPhases.set(uid, 'rest');
  propOwners.fill(NO_OWNER);
  goneCount = 0;
  seedPoses();
}
