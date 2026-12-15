// Per-round hole-vs-hole state for the HUD and Results: who swallowed the player, the latest
// swallow event, the final place and how many rivals started. Plain module state like session's
// cue counters; session.ts publishes it and resets it. Kept out of session.ts for file size.
import { type HoleSwallow, type Place, type RoundStatus, placeOf } from '@gape/shared';
import { PLAYER_ID } from '../holeState';
import { allHoles, rivalById } from './holes';

export type { Place };

/** A rival named for a toast or live line: its fixed name and rim colour. */
export interface HoleRef {
  name: string;
  color: string;
}

/** What one swallow frame looked like: the player ate rivals, or two rivals met. */
export type HoleEvent =
  | { kind: 'you'; victims: readonly HoleRef[] }
  | { kind: 'rival'; eater: HoleRef; victim: HoleRef };

let swallowedByName: string | null = null;
let seq = 0;
let latest: HoleEvent | null = null;
let place: Readonly<Place> | null = null;
let rivals = 0;

/** Record which rival swallowed the player. */
export function noteSwallowedBy(name: string): void {
  swallowedByName = name;
}

const refOf = (id: string): HoleRef | undefined => {
  const r = rivalById(id);
  return r ? { name: r.name, color: r.color } : undefined;
};

// Every rival the player ate this frame, or null when it ate none.
function youEvent(events: readonly HoleSwallow[]): HoleEvent | null {
  const victims = events.filter((e) => e.killer === PLAYER_ID).flatMap((e) => refOf(e.victim) ?? []);
  return victims.length > 0 ? { kind: 'you', victims } : null;
}

// The first rival-versus-rival swallow in resolution order, or null.
function rivalEvent(events: readonly HoleSwallow[]): HoleEvent | null {
  for (const e of events) {
    const [eater, victim] = [refOf(e.killer), refOf(e.victim)];
    if (eater && victim) return { kind: 'rival', eater, victim };
  }
  return null;
}

/**
 * Turn one frame's swallows into at most one event, created once so the HUD snapshot does not churn.
 * Returns whether an event was made; a frame where only the player was eaten makes none.
 */
export function noteHoleEvents(events: readonly HoleSwallow[]): boolean {
  const next = youEvent(events) ?? rivalEvent(events);
  if (!next) return false;
  seq += 1;
  latest = next;
  return true;
}

/** Record how many rivals this round started with. */
export function noteRivalCount(count: number): void {
  rivals = count;
}

/** The first time the round is ended with rivals in it, freeze the player's place among every hole. */
export function notePlaceIfEnded(status: RoundStatus): void {
  if (status !== 'ended' || place || rivals === 0) return;
  place = Object.freeze(placeOf(allHoles(), PLAYER_ID));
}

/** Clear everything a round leaves behind; called from the session's single reset. */
export function resetHoleEvents(): void {
  swallowedByName = null;
  seq = 0;
  latest = null;
  place = null;
  rivals = 0;
}

/** The name of the rival that swallowed the player this round, or null. */
export const swallowedBy = (): string | null => swallowedByName;

/** Counts swallow events this round. */
export const eventSeq = (): number => seq;

/** The latest swallow event, or null before any. */
export const lastHoleEvent = (): HoleEvent | null => latest;

/** The player's final place, or null while playing or when there were no rivals. */
export const finalPlace = (): Readonly<Place> | null => place;

/** How many rivals started this round. */
export const rivalCount = (): number => rivals;
