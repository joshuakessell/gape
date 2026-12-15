// Hole swallows hole: applies the shared resolution to the live registry, physics and round.
import { type HoleSwallow, applyEaten, resolveHoleSwallows } from '@gape/shared';
import { PLAYER_ID } from '../holeState';
import { disableHoleRing } from '../physics/rings';
import { SWALLOWED_BUZZ_MS, buzz } from './haptics';
import { allHoles, holeById, rivalById, rivals } from './holes';
import { endBySwallow } from './session';

// One swallow: the killer is paid, the victim is out for the round and its ring is switched off.
function applyOne(e: HoleSwallow): void {
  const killer = holeById(e.killer);
  const victim = holeById(e.victim);
  if (!killer || !victim) return;
  killer.growth = applyEaten(killer.growth, e.gain);
  victim.alive = false;
  disableHoleRing(Number(victim.id));
}

// The player was swallowed: the round ends on this frame and names the swallower.
function endIfPlayerEaten(events: readonly HoleSwallow[]): void {
  const eaten = events.find((e) => e.victim === PLAYER_ID);
  if (!eaten) return;
  endBySwallow(rivalById(eaten.killer)?.name ?? '');
  buzz(SWALLOWED_BUZZ_MS);
}

/** Resolve and apply this frame's hole-vs-hole swallows; call after props are scored, before benchmarks. */
export function applyHoleSwallows(): void {
  if (rivals.length === 0) return; // a lone player has nobody to eat or be eaten by
  const events = resolveHoleSwallows(allHoles());
  for (const e of events) applyOne(e);
  endIfPlayerEaten(events);
}
