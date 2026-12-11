/** Where a round is in its life: before Play, counting down, paused, or over. */
export type RoundStatus = 'ready' | 'running' | 'paused' | 'ended';

/** Why a round ended: the clock ran out, or nothing that fits is left. */
export type RoundEndReason = 'timeout' | 'cleared';

/** Tuning numbers for a round's clock and its points benchmarks. */
export interface RoundConfig {
  openingTime: number;
  firstBenchmark: number;
  benchmarkMultiplier: number;
  extension: number;
}

/** Relaxed pace: 60 s start, first goal 30 pts, each goal x1.3, +20 s per goal. */
export const DEFAULT_ROUND_CONFIG: RoundConfig = {
  openingTime: 60,
  firstBenchmark: 30,
  benchmarkMultiplier: 1.3,
  extension: 20,
};

/** Running state of one round's clock. */
export interface RoundState {
  status: RoundStatus;
  endReason: RoundEndReason | null;
  timeLeft: number;
  elapsed: number;
  benchmarkIndex: number;
}

const TIME_EPSILON = 1e-6;

/** A fresh round waiting for Play, with the full opening time on the clock. */
export function initialRound(c: RoundConfig): RoundState {
  return { status: 'ready', endReason: null, timeLeft: c.openingTime, elapsed: 0, benchmarkIndex: 0 };
}

/** Start the countdown; only a ready round can begin. */
export function beginRound(s: RoundState): RoundState {
  if (s.status !== 'ready') return s;
  return { ...s, status: 'running' };
}

/** Advance a running round by dt; the round ends with a timeout at zero. */
export function tickRound(s: RoundState, dt: number): RoundState {
  if (s.status !== 'running') return s;
  const used = Math.min(Math.max(dt, 0), s.timeLeft);
  const timeLeft = s.timeLeft - used;
  const elapsed = s.elapsed + used;
  if (timeLeft <= 0) return { ...s, timeLeft: 0, elapsed, status: 'ended', endReason: 'timeout' };
  return { ...s, timeLeft, elapsed };
}

/** Whole seconds shown on the HUD: never 0 while the round is still going. */
export function secondsLeftOf(s: RoundState): number {
  if (s.status === 'ended') return 0;
  return Math.max(1, Math.ceil(s.timeLeft - TIME_EPSILON));
}

/** Whole seconds survived, robust to float accumulation over many frames. */
export function elapsedSecondsOf(s: RoundState): number {
  return Math.floor(s.elapsed + TIME_EPSILON);
}
