import {
  GROUND_FRICTION,
  GROUND_GROUPS,
  WALL_GROUPS,
  WALL_HALF_HEIGHT,
  WALL_HALF_THICKNESS,
  WALL_MARGIN,
  groundHalfExtent,
} from '@gape/shared';
import type { World } from '@dimforge/rapier3d-compat';
import { PLAY_BOUNDS } from '../holeState';
import type { Rapier } from './rapierLoader';

/** The fixed ground slab, top at y 0. */
export function addGround(R: Rapier, world: World): void {
  const body = world.createRigidBody(R.RigidBodyDesc.fixed());
  const half = groundHalfExtent(PLAY_BOUNDS);
  const desc = R.ColliderDesc.cuboid(half, 0.5, half)
    .setTranslation(0, -0.5, 0)
    .setCollisionGroups(GROUND_GROUPS)
    .setFriction(GROUND_FRICTION);
  world.createCollider(desc, body);
}

function wallDesc(R: Rapier, half: { x: number; z: number }, at: { x: number; z: number }) {
  return R.ColliderDesc.cuboid(half.x, WALL_HALF_HEIGHT, half.z)
    .setTranslation(at.x, WALL_HALF_HEIGHT, at.z)
    .setCollisionGroups(WALL_GROUPS);
}

/** Four fixed walls just outside the play area stop props in both phases. */
export function addWalls(R: Rapier, world: World): void {
  const { halfW, halfH } = PLAY_BOUNDS;
  const edgeX = halfW + WALL_MARGIN + WALL_HALF_THICKNESS;
  const edgeZ = halfH + WALL_MARGIN + WALL_HALF_THICKNESS;
  const long = { x: halfW + WALL_MARGIN + 2 * WALL_HALF_THICKNESS, z: WALL_HALF_THICKNESS };
  const wide = { x: WALL_HALF_THICKNESS, z: halfH + WALL_MARGIN + 2 * WALL_HALF_THICKNESS };
  const body = world.createRigidBody(R.RigidBodyDesc.fixed());
  world.createCollider(wallDesc(R, long, { x: 0, z: edgeZ }), body);
  world.createCollider(wallDesc(R, long, { x: 0, z: -edgeZ }), body);
  world.createCollider(wallDesc(R, wide, { x: edgeX, z: 0 }), body);
  world.createCollider(wallDesc(R, wide, { x: -edgeX, z: 0 }), body);
}
