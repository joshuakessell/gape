// The only module that changes round status or resets game state. Kept free of
// React, three and DOM access so node-environment tests can drive it directly.
import {
  DEFAULT_ROUND_CONFIG,
  type RoundState,
  type RoundStatus,
  beginRound,
  benchmarkAt,
  elapsedSecondsOf,
  endRound,
  initialRound,
  pauseRound,
  previousBenchmark,
  resumeRound,
  secondsLeftOf,
} from '@gape/shared';
import { holeState, resetHole } from '../holeState';
import { resetPhysics } from '../physics/world';
import { STAGE_UP_BUZZ_MS, buzz } from './haptics';
import {
  eventSeq,
  finalPlace,
  lastHoleEvent,
  noteRivalCount,
  noteSwallowedBy,
  resetHoleEvents,
  rivalCount,
  swallowedBy,
} from './holeEvents';
import { rivals } from './holes';
import { resetProps } from './propsRuntime';
import { startRivals, stopRivals } from './rivalSystem';
import { currentRivalConfig } from './rivalTuning';
import { resetStageFx, triggerPulse } from './stageFx';
import { type Cue, type PauseReason, type PhysicsStatus, type Screen, setHud } from './store';

/** Mutable round state for the local game. */
export const round: { state: RoundState } = { state: initialRound(DEFAULT_ROUND_CONFIG) };

let epoch = 0;
let extensionSeq = 0;
let extensionSeconds = 0;
let stageSeq = 0;
let announcedTier = 0;
let lastCue: Cue | null = null;
let pauseReason: PauseReason | null = null;
// Engine boot state. resetGame leaves both alone: the engine stays loaded across rounds.
let physicsStatus: PhysicsStatus = 'idle';
let playPending = false;

/** Increments on every reset, so per-round view state can tell rounds apart. */
export function getEpoch(): number {
  return epoch;
}

/** Record that count benchmarks were reached this frame, for the HUD's +Ns pop. */
export function noteExtension(count: number): void {
  if (count <= 0) return;
  extensionSeq += 1;
  extensionSeconds = count * DEFAULT_ROUND_CONFIG.extension;
  lastCue = 'goal';
}

/** A swallow frame outranks a goal reached on the same frame; noteStageUp, called after, outranks both. */
export function noteHoleCue(): void {
  lastCue = 'hole';
}

/** One cue per stage increase, however many thresholds one frame crossed. */
export function noteStageUp(tier: number): void {
  if (tier <= announcedTier) return;
  announcedTier = tier;
  stageSeq += 1;
  lastCue = 'stage';
  triggerPulse();
  buzz(STAGE_UP_BUZZ_MS);
}

/** The player was swallowed by this rival: the round ends now, with the swallower's name for Results. */
export function endBySwallow(name: string): void {
  if (round.state.status !== 'running') return;
  noteSwallowedBy(name);
  round.state = endRound(round.state, 'swallowed');
}

const SCREENS: Record<RoundStatus, Screen> = {
  ready: 'title',
  running: 'playing',
  paused: 'paused',
  ended: 'results',
};

function screenFor(status: RoundStatus): Screen {
  return SCREENS[status];
}

// The hole-vs-hole part of the snapshot: who ate the player, the latest event, the place, the rival count.
function holeFields() {
  return {
    swallowedBy: swallowedBy(),
    eventSeq: eventSeq(),
    holeEvent: lastHoleEvent(),
    place: finalPlace(),
    rivalCount: rivalCount(),
  };
}

/** Push the current round and growth numbers to the HUD store. */
export function publishHud(): void {
  setHud({
    screen: screenFor(round.state.status),
    secondsLeft: secondsLeftOf(round.state),
    score: holeState.growth.score,
    tier: holeState.growth.tier,
    elapsed: elapsedSecondsOf(round.state),
    endReason: round.state.endReason,
    benchmark: benchmarkAt(round.state.benchmarkIndex, DEFAULT_ROUND_CONFIG),
    prevBenchmark: previousBenchmark(round.state.benchmarkIndex, DEFAULT_ROUND_CONFIG),
    extensionSeq,
    extensionSeconds,
    stageSeq,
    lastCue,
    pauseReason,
    physics: physicsStatus,
    playPending,
    ...holeFields(),
  });
}

/** Record the engine's boot status and whether a Play tap is waiting for it. */
export function notePhysics(status: PhysicsStatus, pending: boolean): void {
  physicsStatus = status;
  playPending = pending;
  publishHud();
}

/** True while a Play tap is waiting for the engine. */
export function isPlayPending(): boolean {
  return playPending;
}

/** The single reset list: everything a new round starts from. */
export function resetGame(): void {
  resetHoleEvents();
  stopRivals(); // before the physics reset, which then leaves only the player's ring on
  resetHole();
  resetProps();
  // After resetProps: body poses come from the reseeded pose buffer.
  resetPhysics({ x: holeState.pos.x, z: holeState.pos.z, radius: holeState.growth.radius });
  round.state = initialRound(DEFAULT_ROUND_CONFIG);
  extensionSeq = 0;
  extensionSeconds = 0;
  stageSeq = 0;
  announcedTier = 0;
  lastCue = null;
  resetStageFx();
  pauseReason = null;
  epoch += 1;
}

/** Play / Play Again. Ignored unless on the Title or Results screen. */
export function startRound(): void {
  const { status } = round.state;
  if (status !== 'ready' && status !== 'ended') return;
  resetGame();
  startRivals(currentRivalConfig());
  noteRivalCount(rivals.length);
  round.state = beginRound(round.state);
  publishHud();
}

/** Back to Title / Quit to Title. Ignored unless on Results or Pause; same reset as Play Again. */
export function toTitle(): void {
  const { status } = round.state;
  if (status !== 'ended' && status !== 'paused') return;
  resetGame();
  publishHud();
}

/** Freeze a running round. Ignored on any other screen. */
export function pauseGame(reason: PauseReason): void {
  if (round.state.status !== 'running') return;
  round.state = pauseRound(round.state);
  pauseReason = reason;
  publishHud();
}

/** Continue a paused round. Only ever called by a player action. */
export function resumeGame(): void {
  if (round.state.status !== 'paused') return;
  round.state = resumeRound(round.state);
  pauseReason = null;
  lastCue = null; // the cue was already announced; resuming must not speak it again
  publishHud();
}

/** Pause when running, resume when paused. */
export function togglePause(): void {
  if (round.state.status === 'running') pauseGame('manual');
  else resumeGame();
}

// Match on code (layout-independent) or key, since some keyboards and
// automation send a keydown with key set but an empty code.
const PAUSE_KEYS = new Set(['Escape', 'KeyP', 'p', 'P']);

function onPauseKey(e: Event): void {
  const { code, key, repeat } = e as KeyboardEvent;
  if (repeat) return;
  if (PAUSE_KEYS.has(code) || PAUSE_KEYS.has(key)) togglePause();
}

/**
 * Auto-pause when the page is hidden, and Escape / P toggle pause. Never
 * resumes on its own when the page comes back. Returns the cleanup, so it can
 * be used directly as a StrictMode-safe effect.
 */
export function subscribeSessionEvents(): () => void {
  const onVisibility = (): void => {
    if (document.visibilityState === 'hidden') pauseGame('hidden');
  };
  const onPageHide = (): void => pauseGame('hidden');
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('keydown', onPauseKey);
  return () => {
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onPageHide);
    window.removeEventListener('keydown', onPauseKey);
  };
}
