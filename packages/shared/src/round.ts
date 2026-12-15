/** Where a round is in its life: before Play, counting down, paused, or over. */
export type RoundStatus = 'ready' | 'running' | 'paused' | 'ended';

/** Why a round ended: the clock ran out, nothing that fits is left, or the player was swallowed. */
export type RoundEndReason = 'timeout' | 'cleared' | 'swallowed';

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

/** Most benchmarks one applyScore call may pass, so a flat curve cannot hang the game. */
export const MAX_BENCHMARK_CHAIN = 50;

/** Total-score target at an index; closed form, so rounding never drifts. */
export function benchmarkAt(index: number, c: RoundConfig): number {
  return Math.round(c.firstBenchmark * c.benchmarkMultiplier ** index);
}

/** The benchmark before this one, or 0 before the first. */
export function previousBenchmark(index: number, c: RoundConfig): number {
  return index === 0 ? 0 : benchmarkAt(index - 1, c);
}

/** Each benchmark reached adds the extension on top of the time left. */
export function applyScore(s: RoundState, score: number, c: RoundConfig): RoundState {
  if (s.status !== 'running') return s;
  let next = s;
  for (let i = 0; i < MAX_BENCHMARK_CHAIN; i++) {
    if (score < benchmarkAt(next.benchmarkIndex, c)) break;
    next = { ...next, benchmarkIndex: next.benchmarkIndex + 1, timeLeft: next.timeLeft + c.extension };
  }
  return next;
}

/** Fraction of the way from the previous benchmark to the next, clamped to 0..1. */
export function benchmarkProgress(score: number, prevBenchmark: number, benchmark: number): number {
  if (benchmark <= prevBenchmark) return 1;
  const f = (score - prevBenchmark) / (benchmark - prevBenchmark);
  return Math.min(1, Math.max(0, f));
}

/** End a running or paused round early, for example when the map is cleared. */
export function endRound(s: RoundState, reason: RoundEndReason): RoundState {
  if (s.status !== 'running' && s.status !== 'paused') return s;
  return { ...s, status: 'ended', endReason: reason };
}

/** Freeze a running round; the clock stops because tickRound ignores it. */
export function pauseRound(s: RoundState): RoundState {
  if (s.status !== 'running') return s;
  return { ...s, status: 'paused' };
}

/** Continue a paused round from exactly where it stopped. */
export function resumeRound(s: RoundState): RoundState {
  if (s.status !== 'paused') return s;
  return { ...s, status: 'running' };
}
