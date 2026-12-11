import { describe, expect, it } from 'vitest';
import { stepGame } from '../game/gameLoop';
import { getEpoch, publishHud, resetGame, round, startRound, toTitle } from '../game/session';
import { getHud } from '../game/store';

const DT = 1 / 32;
const CAP = 4000;

function stepUntilResults(): void {
  let i = 0;
  while (getHud().screen !== 'results' && i < CAP) {
    stepGame(DT);
    i += 1;
  }
  if (i >= CAP) throw new Error('round never ended');
}

describe('round session', () => {
  it('runs Title, Play, countdown, Results and Play Again', () => {
    expect(getHud().screen).toBe('title');
    const before = round.state;
    stepGame(DT);
    expect(round.state).toBe(before);

    startRound();
    expect(getHud()).toMatchObject({ screen: 'playing', secondsLeft: 60 });

    for (let i = 0; i < 32; i++) stepGame(DT);
    expect(getHud().secondsLeft).toBe(59);

    stepUntilResults();
    expect(getHud()).toMatchObject({ endReason: 'timeout', secondsLeft: 0, elapsed: 60 });

    startRound();
    expect(getHud()).toMatchObject({ screen: 'playing', secondsLeft: 60 });
    expect(round.state.elapsed).toBe(0);
  });

  it('goes Back to Title from Results and ignores double taps', () => {
    resetGame();
    publishHud();
    startRound();

    const epoch = getEpoch();
    const state = round.state;
    startRound();
    expect(getEpoch()).toBe(epoch);
    expect(round.state).toBe(state);

    toTitle();
    expect(getHud().screen).toBe('playing');
    expect(getEpoch()).toBe(epoch);

    stepUntilResults();
    toTitle();
    expect(getHud()).toMatchObject({ screen: 'title', secondsLeft: 60 });
    expect(round.state.status).toBe('ready');
    expect(getEpoch()).toBe(epoch + 1);

    toTitle();
    expect(getEpoch()).toBe(epoch + 1);
  });
});
