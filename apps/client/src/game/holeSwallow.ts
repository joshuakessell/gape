// Hole swallows hole: applies the shared resolution to the live registry, physics and round.
import { type HoleSwallow, applyEaten, resolveHoleSwallows } from '@gape/shared';
import { PLAYER_ID } from '../holeState';
import { disableHoleRing } from '../physics/rings';
import { SWALLOWED_BUZZ_MS, SWALLOW_BUZZ_MS, buzz } from './haptics';
import { noteHoleEvents } from './holeEvents';
import { allHoles, bumpRoster, holeById, rivalById, rivals } from './holes';
import { graceSeconds } from './rivalTuning';
import { transferPitProps } from './propsRuntime';
import { endBySwallow } from './session';

// Who the opening grace protects from being swallowed.
const GRACE_PROTECTED: ReadonlySet<string> = new Set([PLAYER_ID]);

// One swallow: the killer is paid, the victim is out for the round, its ring is off and its pit props go to the killer.
function applyOne(e: HoleSwallow): void {
  const killer = holeById(e.killer);
  const victim = holeById(e.victim);
  if (!killer || !victim) return;
  killer.growth = applyEaten(killer.growth, e.gain);
  victim.alive = false;
  disableHoleRing(Number(victim.id));
  transferPitProps(Number(victim.id), Number(killer.id));
  bumpRoster();
}

// The player was swallowed: the round ends on this frame and names the swallower.
function endIfPlayerEaten(events: readonly HoleSwallow[]): boolean {
  const eaten = events.find((e) => e.victim === PLAYER_ID);
  if (!eaten) return false;
  endBySwallow(rivalById(eaten.killer)?.name ?? '');
  buzz(SWALLOWED_BUZZ_MS);
  return true;
}

// One short tap per frame the player ate any rival (nothing for rival versus rival).
function buzzIfPlayerAte(events: readonly HoleSwallow[]): void {
  if (events.some((e) => e.killer === PLAYER_ID)) buzz(SWALLOW_BUZZ_MS);
}

/**
 * Resolve and apply this frame's hole-vs-hole swallows; call after props are scored, before benchmarks.
 * elapsed is the round time in seconds; the player cannot be swallowed during the opening grace (graceSeconds). Returns whether the frame produced a HUD event (see noteHoleEvents).
 */
export function applyHoleSwallows(elapsed: number): boolean {
  if (rivals.length === 0) return false; // a lone player has nobody to eat or be eaten by
  const events = resolveHoleSwallows(allHoles(), elapsed < graceSeconds() ? GRACE_PROTECTED : undefined);
  for (const e of events) applyOne(e);
  if (!endIfPlayerEaten(events)) buzzIfPlayerAte(events);
  return noteHoleEvents(events, elapsed);
}
