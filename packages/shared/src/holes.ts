import { fitsInHole } from './footprint.js';
import type { GrowthState } from './growth.js';
import type { Vec2 } from './vec2.js';

/** What the shared rules need to know about any hole, the player's or a rival's. */
export interface HoleCore {
  id: string;
  pos: Vec2;
  growth: GrowthState;
  alive: boolean;
}

/** One hole swallowing another this frame, with the points the swallower gains. */
export interface HoleSwallow {
  killer: string;
  victim: string;
  gain: number;
}

/** Flat bonus on top of half the victim's score: a third of the first benchmark (30). */
export const HOLE_SWALLOW_BONUS = 10;

/** Points a swallower gains: half the victim's score, rounded, plus the bonus. */
export function swallowGain(victimScore: number): number {
  return Math.round(victimScore / 2) + HOLE_SWALLOW_BONUS;
}

const discOf = (h: HoleCore) => ({ center: h.pos, r: h.growth.radius });

/** A hole is swallowed only when it fits inside a strictly larger one; equals never do. */
export function swallowsHole(big: HoleCore, small: HoleCore): boolean {
  if (!big.alive || !small.alive) return false;
  if (big.growth.radius <= small.growth.radius) return false;
  return fitsInHole(discOf(big), discOf(small));
}

const byRadiusThenId = (a: HoleCore, b: HoleCore): number =>
  a.growth.radius - b.growth.radius || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** The smallest strictly larger hole after index i that is still around and contains it. */
function findKiller(sorted: readonly HoleCore[], i: number, gone: ReadonlySet<string>): HoleCore | undefined {
  const victim = sorted[i];
  if (!victim) return undefined;
  for (let j = i + 1; j < sorted.length; j++) {
    const big = sorted[j];
    if (big && !gone.has(big.id) && swallowsHole(big, victim)) return big;
  }
  return undefined;
}

const NONE: ReadonlySet<string> = new Set();

/**
 * Who swallows whom this frame. The smallest victim goes first, into the smallest strictly
 * larger hole containing it; gains use the victim's score at that moment, so a chain passes
 * shares upward. A hole whose id is in protectedIds (a grace window) is never a victim, so it is
 * never counted as swallowed here and no gain or killer is derived from it. It can still swallow.
 * Pure and independent of the input order; the input is never mutated.
 */
export function resolveHoleSwallows(holes: readonly HoleCore[], protectedIds: ReadonlySet<string> = NONE): HoleSwallow[] {
  const sorted = holes.filter((h) => h.alive).sort(byRadiusThenId);
  const scores = new Map(sorted.map((h) => [h.id, h.growth.score]));
  const gone = new Set<string>();
  const events: HoleSwallow[] = [];
  sorted.forEach((victim, i) => {
    const killer = gone.has(victim.id) || protectedIds.has(victim.id) ? undefined : findKiller(sorted, i, gone);
    if (!killer) return;
    const gain = swallowGain(scores.get(victim.id) ?? 0);
    scores.set(killer.id, (scores.get(killer.id) ?? 0) + gain);
    gone.add(victim.id);
    events.push({ killer: killer.id, victim: victim.id, gain });
  });
  return events;
}

/** A hole's final standing: rank 1 is best, total is every hole that started the round. */
export interface Place {
  rank: number;
  total: number;
}

/** Place by score, ties sharing the better place; swallowed holes count at their frozen score. */
export function placeOf(holes: readonly HoleCore[], id: string): Place {
  const me = holes.find((h) => h.id === id);
  if (!me) return { rank: 1, total: holes.length };
  const ahead = holes.filter((h) => h.growth.score > me.growth.score).length;
  return { rank: 1 + ahead, total: holes.length };
}
