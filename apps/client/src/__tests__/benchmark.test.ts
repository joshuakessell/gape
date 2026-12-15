import { describe, expect, it } from 'vitest';
import { stepGame } from '../game/gameLoop';
import { markGone, propPhases } from '../game/propsRuntime';
import { resetGame, round, startRound } from '../game/session';
import { getHud } from '../game/store';
import { holeState } from '../holeState';

const DT = 1 / 32;

/** A running round where no prop fits, so only the scores a test sets count. */
function freshRound(): void {
  resetGame();
  startRound();
  holeState.growth = { ...holeState.growth, radius: 0.01 };
}

function setScore(score: number): void {
  holeState.growth = { ...holeState.growth, score };
}

describe('benchmarks in the game loop', () => {
  it('extends the clock, chains double crossings and saves a buzzer frame', () => {
    freshRound();
    expect(round.state.benchmarkIndex).toBe(0);
    expect(getHud().extensionSeq).toBe(0);

    setScore(30);
    stepGame(DT);
    expect(round.state.benchmarkIndex).toBe(1);
    expect(round.state.timeLeft).toBe(60 + 20 - DT);
    expect(getHud()).toMatchObject({ benchmark: 39, prevBenchmark: 30, extensionSeq: 1, extensionSeconds: 20 });

    setScore(51);
    stepGame(DT);
    expect(round.state.benchmarkIndex).toBe(3);
    expect(getHud()).toMatchObject({ extensionSeq: 2, extensionSeconds: 40 });

    round.state = { ...round.state, timeLeft: 1 / 64 };
    setScore(66);
    stepGame(DT);
    expect(round.state.benchmarkIndex).toBe(4);
    expect(round.state.status).toBe('running');
    expect(round.state.timeLeft).toBe(1 / 64 + 20 - DT);
  });

  it('ends the round as cleared once every prop is gone', () => {
    freshRound();
    for (let i = 0; i < 64; i++) stepGame(DT);
    for (const uid of propPhases.keys()) markGone(uid);
    stepGame(DT);
    expect(getHud()).toMatchObject({ screen: 'results', endReason: 'cleared', elapsed: 2 });
    resetGame();
  });
});
