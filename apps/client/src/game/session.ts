// The only module that changes round status or resets game state. Kept free of
// React, three and DOM access so node-environment tests can drive it directly.
import {
  DEFAULT_ROUND_CONFIG,
  type RoundState,
  type RoundStatus,
  beginRound,
  benchmarkAt,
  elapsedSecondsOf,
  initialRound,
  previousBenchmark,
  secondsLeftOf,
} from '@gape/shared';
import { holeState, resetHole } from '../holeState';
import { resetProps } from './propsRuntime';
import { type Screen, setHud } from './store';

/** Mutable round state for the local game. */
export const round: { state: RoundState } = { state: initialRound(DEFAULT_ROUND_CONFIG) };

let epoch = 0;
let extensionSeq = 0;
let extensionSeconds = 0;

/** Increments on every reset, so per-round view state can tell rounds apart. */
export function getEpoch(): number {
  return epoch;
}

/** Record that count benchmarks were reached this frame, for the HUD's +Ns pop. */
export function noteExtension(count: number): void {
  if (count <= 0) return;
  extensionSeq += 1;
  extensionSeconds = count * DEFAULT_ROUND_CONFIG.extension;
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
  });
}

/** The single reset list: everything a new round starts from. */
export function resetGame(): void {
  resetHole();
  resetProps();
  round.state = initialRound(DEFAULT_ROUND_CONFIG);
  extensionSeq = 0;
  extensionSeconds = 0;
  epoch += 1;
}

/** Play / Play Again. Ignored unless on the Title or Results screen. */
export function startRound(): void {
  const { status } = round.state;
  if (status !== 'ready' && status !== 'ended') return;
  resetGame();
  round.state = beginRound(round.state);
  publishHud();
}

/** Back to Title. Ignored unless on the Results screen; same reset as Play Again. */
export function toTitle(): void {
  if (round.state.status !== 'ended') return;
  resetGame();
  publishHud();
}
