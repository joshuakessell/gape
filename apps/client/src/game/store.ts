// Tiny external store for the DOM overlays, read via React 19's
// useSyncExternalStore. The session publishes a full snapshot every step, but
// the snapshot object only changes (and listeners only fire) when some field
// actually differs, so the per-frame game loop never forces React re-renders.
import type { RoundEndReason } from '@gape/shared';

type Listener = () => void;

/** Why the round is paused: the pause button/key, or the page was hidden. */
export type PauseReason = 'manual' | 'hidden';

/** Where the lazily loaded physics engine is: not started, loading, usable, or failed. */
export type PhysicsStatus = 'idle' | 'loading' | 'ready' | 'error';

/** Which overlay is showing; always derived from the round status. */
export type Screen = 'title' | 'playing' | 'paused' | 'results';

/** The last HUD cue that fired: a benchmark goal or a stage-up. */
export type Cue = 'goal' | 'stage';

export interface HudSnapshot {
  screen: Screen;
  secondsLeft: number;
  score: number;
  tier: number;
  elapsed: number;
  endReason: RoundEndReason | null;
  benchmark: number;
  prevBenchmark: number;
  extensionSeq: number;
  extensionSeconds: number;
  /** Counts stage-ups this round; keys the banner so each one replays it. */
  stageSeq: number;
  lastCue: Cue | null;
  pauseReason: PauseReason | null;
  physics: PhysicsStatus;
  /** A Play tap is waiting for the engine; the round starts by itself when it is ready. */
  playPending: boolean;
  /** Name of the rival that swallowed the player this round, or null. */
  swallowedBy: string | null;
}

export const INITIAL_HUD: HudSnapshot = {
  screen: 'title',
  secondsLeft: 0,
  score: 0,
  tier: 0,
  elapsed: 0,
  endReason: null,
  benchmark: 0,
  prevBenchmark: 0,
  extensionSeq: 0,
  extensionSeconds: 0,
  stageSeq: 0,
  lastCue: null,
  pauseReason: null,
  physics: 'idle',
  playPending: false,
  swallowedBy: null,
};

let snapshot: HudSnapshot = INITIAL_HUD;
const listeners = new Set<Listener>();

export function getHud(): HudSnapshot {
  return snapshot;
}

export function subscribeHud(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function differs(next: HudSnapshot): boolean {
  const keys = Object.keys(next) as (keyof HudSnapshot)[];
  return keys.some((key) => next[key] !== snapshot[key]);
}

/** Replace the snapshot and notify, but only when some field changed. */
export function setHud(next: HudSnapshot): void {
  if (!differs(next)) return;
  snapshot = next;
  for (const listener of listeners) listener();
}
