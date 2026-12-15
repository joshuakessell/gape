// The ring pool: one kinematic rim ring per hole id. A slot is created the first time its hole shows
// up and is then only enabled or disabled, so the engine handles stay the same from round to round.
import { RING_TELEPORT } from '@gape/shared';
import type { World } from '@dimforge/rapier3d-compat';
import type { HoleView } from './propBodies';
import { type HoleBody, createHoleBody, moveHoleBody, placeHoleBody, resizeHoleBody } from './holeBody';
import type { Rapier } from './rapierLoader';

/** Where a round starts one hole: its id, centre and opening radius. */
export interface HoleStart {
  id: number;
  x: number;
  z: number;
  radius: number;
}

interface Slot {
  ring: HoleBody;
  /** Where the ring was left after the last frame that stepped; the start of the next interpolation. */
  at: { x: number; z: number };
  /** False while the ring's body is disabled. */
  on: boolean;
}

const pool: { R: Rapier | null; world: World | null; slots: (Slot | undefined)[] } = { R: null, world: null, slots: [] };

/** Start a pool in this world with the player's ring (id 0). */
export function initRings(R: Rapier, world: World, radius: number): void {
  pool.R = R;
  pool.world = world;
  pool.slots = [{ ring: createHoleBody(R, world, radius), at: { x: 0, z: 0 }, on: true }];
}

/** Forget the pool (a failed boot freed its world). */
export function freeRings(): void {
  pool.R = null;
  pool.world = null;
  pool.slots = [];
}

/** The ring body of one hole id, or null when that hole never had one. */
export function ringSlot(id: number): HoleBody | null {
  return pool.slots[id]?.ring ?? null;
}

/** How many rings are switched on. */
export function enabledRingCount(): number {
  return pool.slots.filter((s) => s?.on).length;
}

// The slot of a hole id, made on first use.
function ensure(id: number, radius: number): Slot | null {
  const { R, world } = pool;
  if (!R || !world) return null;
  pool.slots[id] ??= { ring: createHoleBody(R, world, radius), at: { x: 0, z: 0 }, on: true };
  return pool.slots[id]!;
}

// Put a ring down at a spot with no velocity: placement is never a sweep, so a spawn pushes no props.
function placeAt(slot: Slot, x: number, z: number): void {
  placeHoleBody(slot.ring, x, z);
  slot.at.x = x;
  slot.at.z = z;
}

// Switch a ring on, sized and placed at its start.
function enableAt(slot: Slot, start: { x: number; z: number; radius: number }): void {
  slot.ring.body.setEnabled(true);
  slot.on = true;
  resizeHoleBody(slot.ring, start.radius);
  placeAt(slot, start.x, start.z);
}

// Resize the ring to the opening; a jump longer than RING_TELEPORT is a placement, so
// the ring is set down there instead of being swept through props (Pitfall 4).
function syncOne(slot: Slot, view: HoleView): void {
  if (!slot.on) return enableAt(slot, view);
  resizeHoleBody(slot.ring, view.radius);
  if (Math.hypot(view.x - slot.at.x, view.z - slot.at.z) > RING_TELEPORT) placeAt(slot, view.x, view.z);
}

/** Make sure every view's ring exists, is on, matches its opening and sits at its hole (placed after a long jump). */
export function syncRings(views: readonly HoleView[]): void {
  for (const view of views) {
    const slot = ensure(view.id, view.radius);
    if (slot) syncOne(slot, view);
  }
}

/** Move every view's ring a fraction k of the way from where it was to its hole. */
export function stepRings(views: readonly HoleView[], k: number): void {
  for (const view of views) {
    const slot = pool.slots[view.id];
    if (!slot) continue;
    moveHoleBody(slot.ring, slot.at.x + (view.x - slot.at.x) * k, slot.at.z + (view.z - slot.at.z) * k);
  }
}

/** After a frame that stepped: each ring's next interpolation starts where its hole is now. */
export function settleRings(views: readonly HoleView[]): void {
  for (const view of views) {
    const slot = pool.slots[view.id];
    if (!slot) continue;
    slot.at.x = view.x;
    slot.at.z = view.z;
  }
}

/** Switch one ring off (a swallowed hole); nothing happens for an id that never had a ring. */
export function disableHoleRing(id: number): void {
  const slot = pool.slots[id];
  if (!slot || !slot.on) return;
  slot.ring.body.setEnabled(false);
  slot.on = false;
}

/**
 * Start a round's rings: each listed hole's ring is on, sized and placed (never swept) at its start;
 * every other ring is switched off. The slots stay in the pool, so a later round reuses the same bodies.
 */
export function setHoleRings(starts: readonly HoleStart[]): void {
  const ids = new Set(starts.map((s) => s.id));
  pool.slots.forEach((_, id) => {
    if (!ids.has(id)) disableHoleRing(id);
  });
  for (const start of starts) {
    const slot = ensure(start.id, start.radius);
    if (slot) enableAt(slot, start);
  }
}
