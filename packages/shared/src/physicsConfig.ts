import type { PropClass } from './manifest.js';
import type { Bounds } from './movement.js';

// Tunable numbers and collision-group layout for the rigid-body world. Pure data
// so the client physics folder and a future server share one source of truth.

/** Collision-group bit: the fixed ground slab. */
export const GROUP_GROUND = 0x1;
/** Collision-group bit: every prop body. */
export const GROUP_PROP = 0x2;
/** Collision-group bit: the hole's rim ring. */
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
/** Boundary walls meet props in both phases: they carry the ground and rim bits. */
export const WALL_GROUPS = interactionGroups(GROUP_GROUND | GROUP_RIM, GROUP_PROP);
/** A prop over the opening skips the ground and meets the rim and other props. */
export const PIT_GROUPS = interactionGroups(GROUP_PROP, GROUP_PROP | GROUP_RIM);

/** Fixed physics step in seconds. */
export const PHYSICS_STEP = 1 / 60;
/** Most fixed steps run per rendered frame; leftover time is dropped beyond this. */
export const MAX_SUBSTEPS = 3;
/** Gravity along y in world units per second squared. */
export const GRAVITY_Y = -20;
/** Friction of the ground collider. */
export const GROUND_FRICTION = 0.8;

/** Half the height of each boundary wall. */
export const WALL_HALF_HEIGHT = 4;
/** Half the thickness of each boundary wall. */
export const WALL_HALF_THICKNESS = 0.5;
/** Gap between the play area edge and the inner face of a wall. */
export const WALL_MARGIN = 0.5;
/** Ground slab margin past the outer face of the walls. */
export const GROUND_PAD = 4;

/** Half the side of the square ground slab: the larger half extent plus the walls and a pad, so props at the edge always rest on ground. */
export function groundHalfExtent(bounds: Bounds): number {
  return Math.max(bounds.halfW, bounds.halfH) + WALL_MARGIN + 2 * WALL_HALF_THICKNESS + GROUND_PAD;
}

/** Linear damping of every prop body. */
export const PROP_LINEAR_DAMPING = 0.05;
/** Angular damping of every prop body. */
export const PROP_ANGULAR_DAMPING = 0.3;

/** Collider material for one size class. */
export interface ClassMaterial {
  density: number;
  friction: number;
  restitution: number;
}

/** Heavier, grippier, deader props as the size class grows. */
export const CLASS_MATERIAL: Record<PropClass, ClassMaterial> = {
  small: { density: 1, friction: 0.6, restitution: 0.05 },
  medium: { density: 1, friction: 0.6, restitution: 0.05 },
  large: { density: 1.2, friction: 0.7, restitution: 0.02 },
  huge: { density: 1.5, friction: 0.8, restitution: 0.02 },
  tower: { density: 1.8, friction: 0.8, restitution: 0.02 },
};

/** Cuboid segments that make up the hole's rim ring. */
export const RING_SEGMENTS = 32;
/** Radial thickness of the rim ring; thick enough that a fast hole cannot tunnel through a prop. */
export const RING_THICKNESS = 0.8;
/** How far the rim ring reaches below the ground. */
export const RING_DEPTH = 8;
/** Segment length multiplier so neighbours overlap and leave no gaps. */
export const RING_OVERLAP = 1.2;
/** Low friction so a prop resting on the rim slides off toward the opening. */
export const RING_FRICTION = 0.2;
/** A one-frame jump longer than this is a placement (reset or test), not steering. */
export const RING_TELEPORT = 2;

/** Seconds between wobble kicks on a prop the hole is too small for; kicks alternate sides. */
export const WOBBLE_PERIOD = 0.16;
/** Upward velocity change in units per second each kick gives (applied as mass times this). */
export const WOBBLE_SPEED = 2.0;
/** Where the kick lands, as a share of the prop's half width from its centre. */
export const WOBBLE_LEVER = 0.8;
/** Thin props still get a lever of at least this half width, so a lamp rocks visibly. */
export const WOBBLE_MIN_HALF_WIDTH = 0.5;

/** Fastest upward speed a prop in the opening may have, so a moving rim never launches it. */
export const PIT_MAX_VY = 3;
/** Fastest horizontal speed a prop in the opening may have relative to the hole itself. */
export const PIT_MAX_HSPEED = 14;
/** A body below this height is lost to the world and ends. */
export const KILL_Y = -20;
/** Seconds a prop may stay committed below ground in the opening before it ends. */
export const PIT_TIMEOUT = 4;
/** Hole speed at and above which a committed prop is carried completely; slower holes carry it in proportion. */
export const CARRY_FULL_SPEED = 4;
