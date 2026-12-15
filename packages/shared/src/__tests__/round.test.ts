import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ROUND_CONFIG,
  MAX_BENCHMARK_CHAIN,
  type RoundState,
  applyScore,
  beginRound,
  benchmarkAt,
  benchmarkProgress,
  endRound,
  previousBenchmark,
  elapsedSecondsOf,
  initialRound,
  pauseRound,
  resumeRound,
  secondsLeftOf,
  tickRound,
} from '../round.js';

const running = (timeLeft: number, elapsed = 0): RoundState => ({
  status: 'running',
  endReason: null,
  timeLeft,
  elapsed,
  benchmarkIndex: 0,
});

describe('initialRound', () => {
  it('starts ready with the opening time on the clock', () => {
    expect(initialRound(DEFAULT_ROUND_CONFIG)).toEqual({
      status: 'ready',
      endReason: null,
      timeLeft: 60,
      elapsed: 0,
      benchmarkIndex: 0,
    });
  });

  it('holds the Relaxed pace numbers', () => {
    expect(DEFAULT_ROUND_CONFIG).toEqual({
      openingTime: 60,
      firstBenchmark: 30,
      benchmarkMultiplier: 1.3,
      extension: 20,
    });
  });
});

describe('beginRound', () => {
  it('moves a ready round to running', () => {
    expect(beginRound(initialRound(DEFAULT_ROUND_CONFIG)).status).toBe('running');
  });

  it('returns the same reference for running and ended rounds', () => {
    const r = running(10);
    expect(beginRound(r)).toBe(r);
    const ended: RoundState = { ...r, status: 'ended', endReason: 'timeout', timeLeft: 0 };
    expect(beginRound(ended)).toBe(ended);
  });
});

describe('tickRound', () => {
  it('subtracts dt from timeLeft and adds it to elapsed', () => {
    const next = tickRound(running(60), 1 / 32);
    expect(next.timeLeft).toBe(60 - 1 / 32);
    expect(next.elapsed).toBe(1 / 32);
    expect(next.status).toBe('running');
  });

  it('returns the same reference unless running', () => {
    const ready = initialRound(DEFAULT_ROUND_CONFIG);
    expect(tickRound(ready, 1)).toBe(ready);
    const ended: RoundState = { ...running(0), status: 'ended', endReason: 'timeout' };
    expect(tickRound(ended, 1)).toBe(ended);
  });

  it('ends with a timeout when dt equals the time left', () => {
    const next = tickRound(running(1 / 32), 1 / 32);
    expect(next).toMatchObject({ status: 'ended', endReason: 'timeout', timeLeft: 0 });
  });

  it('keeps running when dt is just short of the time left', () => {
    const next = tickRound(running(1 / 32), 1 / 64);
    expect(next.status).toBe('running');
    expect(next.timeLeft).toBe(1 / 64);
  });

  it('never adds more elapsed time than was left', () => {
    const next = tickRound(running(1, 59), 5);
    expect(next.elapsed).toBe(60);
    expect(next.status).toBe('ended');
  });

  it('ignores a negative dt', () => {
    const next = tickRound(running(10, 5), -1);
    expect(next.timeLeft).toBe(10);
    expect(next.elapsed).toBe(5);
  });
});

describe('secondsLeftOf', () => {
  it('rounds up and never shows 0 while running', () => {
    expect(secondsLeftOf(initialRound(DEFAULT_ROUND_CONFIG))).toBe(60);
    expect(secondsLeftOf(running(59.00000000001))).toBe(59);
    expect(secondsLeftOf(running(0.0000004))).toBe(1);
  });

  it('is 0 once the round has ended', () => {
    expect(secondsLeftOf({ ...running(0), status: 'ended', endReason: 'timeout' })).toBe(0);
  });
});

describe('elapsedSecondsOf', () => {
  it('does not lose a second to float accumulation', () => {
    expect(elapsedSecondsOf(running(0, 59.9999999999))).toBe(60);
  });
});

describe('benchmarks', () => {
  const C = DEFAULT_ROUND_CONFIG;

  it('follows the closed-form curve and strictly increases', () => {
    const curve = Array.from({ length: 14 }, (_, i) => benchmarkAt(i, C));
    expect(curve).toEqual([30, 39, 51, 66, 86, 111, 145, 188, 245, 318, 414, 538, 699, 909]);
    for (let i = 0; i < 30; i++) expect(benchmarkAt(i + 1, C)).toBeGreaterThan(benchmarkAt(i, C));
  });

  it('has 0 before the first benchmark', () => {
    expect(previousBenchmark(0, C)).toBe(0);
    expect(previousBenchmark(1, C)).toBe(30);
  });

  it('extends the clock on top of what is left when a benchmark is reached', () => {
    const r = running(60);
    expect(applyScore(r, 29, C)).toBe(r);
    expect(applyScore(r, 30, C)).toMatchObject({ benchmarkIndex: 1, timeLeft: 80 });
    expect(applyScore(r, 39, C)).toMatchObject({ benchmarkIndex: 2, timeLeft: 100 });
  });

  it('ignores scores outside a running round', () => {
    for (const status of ['paused', 'ready', 'ended'] as const) {
      const s: RoundState = { ...running(10), status };
      expect(applyScore(s, 1000, C)).toBe(s);
    }
  });

  it('stops after MAX_BENCHMARK_CHAIN with a flat curve', () => {
    const flat = { ...C, benchmarkMultiplier: 1 };
    expect(applyScore(running(10), 1000, flat).benchmarkIndex).toBe(MAX_BENCHMARK_CHAIN);
  });

  it('reports progress through the current segment', () => {
    expect(benchmarkProgress(30, 30, 39)).toBe(0);
    expect(benchmarkProgress(34.5, 30, 39)).toBe(0.5);
    expect(benchmarkProgress(39, 30, 39)).toBe(1);
    expect(benchmarkProgress(50, 30, 39)).toBe(1);
    expect(benchmarkProgress(10, 30, 30)).toBe(1);
  });
});

describe('endRound', () => {
  it('ends a running or paused round with the given reason', () => {
    expect(endRound(running(10), 'cleared')).toMatchObject({ status: 'ended', endReason: 'cleared' });
    expect(endRound({ ...running(10), status: 'paused' }, 'cleared')).toMatchObject({
      status: 'ended',
      endReason: 'cleared',
    });
  });

  it('ends a running or paused round because the player was swallowed', () => {
    expect(endRound(running(10), 'swallowed')).toMatchObject({ status: 'ended', endReason: 'swallowed' });
    expect(endRound({ ...running(10), status: 'paused' }, 'swallowed')).toMatchObject({
      status: 'ended',
      endReason: 'swallowed',
    });
    const ready = initialRound(DEFAULT_ROUND_CONFIG);
    expect(endRound(ready, 'swallowed')).toBe(ready);
  });

  it('leaves ready and ended rounds alone, and the clock stops after it', () => {
    const ready = initialRound(DEFAULT_ROUND_CONFIG);
    expect(endRound(ready, 'cleared')).toBe(ready);
    const ended = endRound(running(10), 'cleared');
    expect(endRound(ended, 'timeout')).toBe(ended);
    expect(tickRound(ended, 1)).toBe(ended);
  });
});

describe('pause and resume', () => {
  it('pauses only a running round and keeps every other field', () => {
    const r = running(10, 5);
    expect(pauseRound(r)).toEqual({ ...r, status: 'paused' });
    for (const status of ['ready', 'paused', 'ended'] as const) {
      const s: RoundState = { ...r, status };
      expect(pauseRound(s)).toBe(s);
    }
  });

  it('resumes only a paused round', () => {
    const p: RoundState = { ...running(10), status: 'paused' };
    expect(resumeRound(p).status).toBe('running');
    for (const status of ['ready', 'running', 'ended'] as const) {
      const s: RoundState = { ...p, status };
      expect(resumeRound(s)).toBe(s);
    }
  });

  it('does not tick while paused, then times out normally after resuming', () => {
    let s = pauseRound(running(1 / 64));
    const paused = s;
    for (let i = 0; i < 10; i++) s = tickRound(s, 1 / 32);
    expect(s).toBe(paused);
    s = tickRound(resumeRound(s), 1 / 32);
    expect(s).toMatchObject({ status: 'ended', endReason: 'timeout', timeLeft: 0 });
  });
});
