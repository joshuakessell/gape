import { type PlacedProp, type PropPhase, placeProps } from '@gape/shared';
import { MANIFEST } from '../content/manifest';
import { PLAY_BOUNDS } from '../holeState';

const SEED = 1337;

/** Deterministic world layout (same seed → same scatter on every load). */
export const placedProps: PlacedProp[] = placeProps(MANIFEST, PLAY_BOUNDS, SEED);

/** Per-prop phase, keyed by uid: on the ground, over the opening, or swallowed. */
export const propPhases = new Map<number, PropPhase>(placedProps.map((p): [number, PropPhase] => [p.uid, 'rest']));

function groupByDef(all: PlacedProp[]): Map<string, PlacedProp[]> {
  const map = new Map<string, PlacedProp[]>();
  for (const p of all) {
    const list = map.get(p.defId) ?? [];
    list.push(p);
    map.set(p.defId, list);
  }
  return map;
}

/** Placed props grouped by archetype, so each InstancedMesh owns its slice. */
export const propsByDef: Map<string, PlacedProp[]> = groupByDef(placedProps);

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

/** Mark one prop swallowed. */
export function markGone(uid: number): void {
  propPhases.set(uid, 'gone');
  poseState.version += 1; // redraw so the hidden instance shows
}

/** How many props are not yet swallowed. */
export function remaining(): number {
  let count = 0;
  for (const phase of propPhases.values()) if (phase !== 'gone') count += 1;
  return count;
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
  seedPoses();
}
