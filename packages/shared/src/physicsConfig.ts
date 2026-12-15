// Tunable numbers and collision-group layout for the rigid-body world. Pure data
// so the client physics folder and a future server share one source of truth.

/** Collision-group bit: the fixed ground slab. */
export const GROUP_GROUND = 0x1;
/** Collision-group bit: every prop body. */
export const GROUP_PROP = 0x2;
/** Collision-group bit: the hole's rim ring (arrives with the ring plan). */
export const GROUP_RIM = 0x4;

/** Pack a membership mask (high 16 bits) and a filter mask (low 16 bits) as the engine expects. */
export function interactionGroups(membership: number, filter: number): number {
  return ((membership << 16) | filter) >>> 0;
}

/** Two colliders meet only when each one's membership hits the other's filter. */
export function groupsInteract(a: number, b: number): boolean {
  const aMember = a >>> 16;
  const aFilter = a & 0xffff;
  const bMember = b >>> 16;
  const bFilter = b & 0xffff;
  return (aMember & bFilter) !== 0 && (bMember & aFilter) !== 0;
}

/** The ground meets props only. */
export const GROUND_GROUPS = interactionGroups(GROUP_GROUND, GROUP_PROP);
/** The rim ring meets props only. */
export const RIM_GROUPS = interactionGroups(GROUP_RIM, GROUP_PROP);
/** A prop at rest meets the ground and other props. */
export const REST_GROUPS = interactionGroups(GROUP_PROP, GROUP_GROUND | GROUP_PROP);
/** A prop over the opening skips the ground and meets the rim and other props. */
export const PIT_GROUPS = interactionGroups(GROUP_PROP, GROUP_PROP | GROUP_RIM);

/** Fixed physics step in seconds. */
export const PHYSICS_STEP = 1 / 60;
/** Most fixed steps run per rendered frame; leftover time is dropped beyond this. */
export const MAX_SUBSTEPS = 3;
/** Gravity along y in world units per second squared. */
export const GRAVITY_Y = -20;
/** Half the side of the square ground slab. */
export const GROUND_HALF_EXTENT = 48;
/** Friction of the ground collider. */
export const GROUND_FRICTION = 0.8;
