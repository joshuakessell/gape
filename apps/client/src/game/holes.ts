import { type HoleCore, SPAWN_MIN_DIST, type Vec2, initialGrowth, pickSpawnPoints } from '@gape/shared';
import { CITY } from '../content/city';
import { RIVAL_NAMES } from '../content/rivals';
import type { HoleView } from '../physics/propBodies';
import type { HoleStart } from '../physics/rings';
import { START_RADIUS, holeState } from '../holeState';
import { RIVAL_RIM_COLORS } from '../scene/palette';

/** A rival hole: the shared hole record plus a fixed name and rim colour. */
export interface Rival extends HoleCore {
  /** 0-based rival index; the id is the index plus 1 (the player is '0'). */
  index: number;
  name: string;
  /** Rim colour as sRGB hex. */
  color: string;
}

/** Any registry entry: the player (no colour here, it keeps the cream rim) or a rival. */
export type RegistryHole = HoleCore & { readonly color?: string };

/** The live rivals, mutated in place so nothing holds a stale list. */
export const rivals: Rival[] = [];

let version = 0;
const listeners = new Set<() => void>();
const holes: RegistryHole[] = [];
let builtFor = -1;

/** A fresh rival at a start position, named and coloured by its index. */
export function makeRival(index: number, pos: Vec2): Rival {
  return {
    id: String(index + 1),
    index,
    name: RIVAL_NAMES[index] ?? `Rival${index + 1}`,
    color: RIVAL_RIM_COLORS[index] ?? '#ffffff',
    pos: { x: pos.x, z: pos.z },
    growth: initialGrowth(START_RADIUS),
    alive: true,
  };
}

/** Tell readers (name chips, toasts) the roster changed: a rival joined, left or was swallowed. */
export function bumpRoster(): void {
  version += 1;
  for (const listener of listeners) listener();
}

/** Replace the rivals with a new list, in place. */
export function setRivals(list: readonly Rival[]): void {
  rivals.length = 0;
  rivals.push(...list);
  bumpRoster();
}

/** Remove every rival; only the player remains. */
export function clearRivals(): void {
  setRivals([]);
}

/** Every hole, the player first then rivals in id order. The array is reused until the roster changes. */
export function allHoles(): readonly RegistryHole[] {
  if (builtFor !== version) {
    holes.length = 0;
    holes.push(holeState, ...rivals);
    builtFor = version;
  }
  return holes;
}

/** The rival with this hole id, or undefined (the player is not a rival). */
export function rivalById(id: string): Rival | undefined {
  return rivals.find((r) => r.id === id);
}

/** Bumps on every roster change; cheap to compare. */
export function rosterVersion(): number {
  return version;
}

/** Subscribe to roster changes; returns the unsubscribe. */
export function subscribeRoster(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The centre of every road crossing: the places a rival may start (they hold only small props). */
const CROSSINGS: readonly Vec2[] = CITY.zones
  .filter((z) => z.kind === 'road' && z.intersection)
  .map((z) => ({ x: (z.rect.x0 + z.rect.x1) / 2, z: (z.rect.z0 + z.rect.z1) / 2 }));

/** Rivals for a new round on spread crossings, one per quadrant first and away from the player's start. */
export function spawnRivals(count: number): Rival[] {
  const avoid = { pos: { x: 0, z: 0 }, minDist: SPAWN_MIN_DIST };
  return pickSpawnPoints(CROSSINGS, count, avoid).map((p, k) => makeRival(k, p));
}

/** The hole with this id: the player ('0') or a rival; undefined for an unknown id. */
export function holeById(id: string): RegistryHole | undefined {
  return allHoles().find((h) => h.id === id);
}

/** Where every alive hole starts, for placing the physics rings. */
export function holeStarts(): HoleStart[] {
  return allHoles()
    .filter((h) => h.alive)
    .map((h) => ({ id: Number(h.id), x: h.pos.x, z: h.pos.z, radius: h.growth.radius }));
}

const viewPool: HoleView[] = [];
const views: HoleView[] = [];

/** One physics view per alive hole in id order. The objects and the list are reused every frame. */
export function holeViews(dt: number): readonly HoleView[] {
  let n = 0;
  for (const h of allHoles()) {
    if (!h.alive) continue;
    const v = (viewPool[n] ??= { id: 0, x: 0, z: 0, radius: 0, tier: 0, dt: 0 });
    v.id = Number(h.id);
    v.x = h.pos.x;
    v.z = h.pos.z;
    v.radius = h.growth.radius;
    v.tier = h.growth.tier;
    v.dt = dt;
    views[n] = v;
    n += 1;
  }
  views.length = n;
  return views;
}
