import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ROUND_CONFIG,
  type RoundState,
  beginRound,
  elapsedSecondsOf,
  initialRound,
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
