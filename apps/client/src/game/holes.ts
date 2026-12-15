import { type HoleCore, type Vec2, initialGrowth } from '@gape/shared';
import { RIVAL_NAMES } from '../content/rivals';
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
