import type { ModelClass } from '../content/models';
import type { Slot } from './slots';

/** Where the player hole starts: the origin (game/holes.ts keeps rivals off it). Kept here so this file stays pure. */
export const PLAYER_SPAWN = { x: 0, z: 0 } as const;

const CLASS_RANK: Readonly<Record<ModelClass, number>> = { small: 0, medium: 1, large: 2, huge: 3, tower: 4 };

interface Point {
  readonly x: number;
  readonly z: number;
}

/** For each model the slots draw, the distance from the spawn to its nearest prop (Infinity when it has none). */
export function nearestByModel(slots: readonly Slot[], spawn: Point): Map<string, number> {
  const nearest = new Map<string, number>();
  for (const slot of slots) {
    if (slot.modelId === null) continue;
    let best = nearest.get(slot.modelId) ?? Infinity;
    for (const p of slot.props) best = Math.min(best, Math.hypot(p.pos.x - spawn.x, p.pos.z - spawn.z));
    nearest.set(slot.modelId, best);
  }
  return nearest;
}

const distance = (nearest: ReadonlyMap<string, number>, id: string): number => nearest.get(id) ?? Infinity;

function byDistance(a: number, b: number): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/** Model ids nearest-to-spawn first, ties broken by smaller class, then by the order given. */
export function loadOrder(entries: readonly { id: string; class: ModelClass }[], nearest: ReadonlyMap<string, number>): string[] {
  return [...entries]
    .sort((a, b) => byDistance(distance(nearest, a.id), distance(nearest, b.id)) || CLASS_RANK[a.class] - CLASS_RANK[b.class])
    .map((e) => e.id);
}
