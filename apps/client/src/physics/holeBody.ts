import {
  RING_DEPTH,
  RING_FRICTION,
  RING_OVERLAP,
  RING_SEGMENTS,
  RING_THICKNESS,
  RIM_GROUPS,
} from '@gape/shared';
import type { Collider, RigidBody, World } from '@dimforge/rapier3d-compat';
import type { Rapier } from './rapierLoader';

/** A kinematic rim ring around one hole. No module state, so Phase 4 can create one per hole. */
export interface HoleBody {
  body: RigidBody;
  colliders: Collider[];
  radius: number;
}

const RESIZE_EPSILON = 1e-4;

function segmentPose(radius: number, i: number) {
  const th = (i / RING_SEGMENTS) * Math.PI * 2;
  const rc = radius + RING_THICKNESS / 2;
  const half = { x: RING_THICKNESS / 2, y: RING_DEPTH / 2, z: ((Math.PI * rc) / RING_SEGMENTS) * RING_OVERLAP };
  const at = { x: rc * Math.cos(th), y: -RING_DEPTH / 2, z: rc * Math.sin(th) };
  // Rotating by -th about Y turns the segment's thickness axis radial.
  return { half, at, rot: { x: 0, y: Math.sin(-th / 2), z: 0, w: Math.cos(-th / 2) } };
}

function shapeSegment(c: Collider, radius: number, i: number): void {
  const { half, at, rot } = segmentPose(radius, i);
  c.setHalfExtents(half);
  c.setTranslationWrtParent(at);
  c.setRotationWrtParent(rot);
}

/** Resize the ring in place so its inner edge sits at the opening radius; tiny changes are skipped. */
export function resizeHoleBody(h: HoleBody, radius: number): void {
  if (Math.abs(radius - h.radius) < RESIZE_EPSILON) return;
  h.radius = radius;
  h.colliders.forEach((c, i) => shapeSegment(c, radius, i));
}

/** Build the ring at the ground plane; its tops sit flush at y 0 just outside the opening. */
export function createHoleBody(R: Rapier, world: World, radius: number): HoleBody {
  const body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
  const colliders: Collider[] = [];
  for (let i = 0; i < RING_SEGMENTS; i++) {
    const desc = R.ColliderDesc.cuboid(RING_THICKNESS / 2, RING_DEPTH / 2, 0.1)
      .setCollisionGroups(RIM_GROUPS)
      .setFriction(RING_FRICTION);
    colliders.push(world.createCollider(desc, body));
  }
  const h: HoleBody = { body, colliders, radius: -1 };
  resizeHoleBody(h, radius);
  return h;
}

/** Steer the ring: the engine derives its velocity from the move, so props on it are carried. */
export function moveHoleBody(h: HoleBody, x: number, z: number): void {
  h.body.setNextKinematicTranslation({ x, y: 0, z });
}

/** Place the ring with no velocity, for resets and test placements. */
export function placeHoleBody(h: HoleBody, x: number, z: number): void {
  h.body.setTranslation({ x, y: 0, z }, true);
}
