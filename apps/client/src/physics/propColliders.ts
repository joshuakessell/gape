import { type PartDims, type PropDef, CLASS_MATERIAL, REST_GROUPS, dimsFor } from '@gape/shared';
import type { Collider, RigidBody, World } from '@dimforge/rapier3d-compat';
import type { Rapier } from './rapierLoader';

/** The engine handles a prop's colliders are made with. */
export interface ColliderCtx {
  R: Rapier;
  world: World;
}

function shapeDesc(R: Rapier, p: PartDims) {
  if (p.shape === 'box') return R.ColliderDesc.cuboid(p.halfX, p.halfY, p.halfZ);
  if (p.shape === 'cone') return R.ColliderDesc.cone(p.halfY, p.halfX);
  return R.ColliderDesc.cylinder(p.halfY, p.halfX);
}

function partDesc(R: Rapier, p: PartDims, def: PropDef) {
  const m = CLASS_MATERIAL[def.class];
  return shapeDesc(R, p)
    .setTranslation(p.offset.x, p.offset.y, p.offset.z)
    .setDensity(m.density)
    .setFriction(m.friction)
    .setRestitution(m.restitution)
    .setCollisionGroups(REST_GROUPS);
}

/** One collider per collider part of the prop, offset on the body, with the class material and the rest groups. */
export function createPropColliders(ctx: ColliderCtx, body: RigidBody, def: PropDef): Collider[] {
  return dimsFor(def).parts.map((p) => ctx.world.createCollider(partDesc(ctx.R, p, def), body));
}
