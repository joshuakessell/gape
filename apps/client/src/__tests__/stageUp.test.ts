import { applyEaten } from '@gape/shared';
import { describe, expect, it } from 'vitest';
import { stepGame } from '../game/gameLoop';
import { resetGame, round, startRound } from '../game/session';
import { getHud } from '../game/store';
import { holeState } from '../holeState';
import { liveMessage } from '../ui/format';

const DT = 1 / 60;

/** A running round on the start stage where no prop fits, so only the points a test adds count. */
function freshRound(score = 0): void {
  resetGame();
  startRound();
  holeState.growth = { ...holeState.growth, radius: 0.01, score };
}

function eat(points: number): void {
  holeState.growth = applyEaten(holeState.growth, points);
}

function stepFrames(count: number): void {
  for (let i = 0; i < count; i++) stepGame(DT);
}

describe('stage-up cue in the game loop', () => {
  it('shows no cue before a stage is reached', () => {
    freshRound(23);
    stepGame(DT);
    expect(getHud()).toMatchObject({ tier: 0, stageSeq: 0, lastCue: null });
  });

  it('cues once per stage increase and never pauses the round', () => {
    freshRound(23);
    eat(1);
    stepGame(DT);
    expect(getHud()).toMatchObject({ tier: 1, stageSeq: 1, lastCue: 'stage' });
    expect(liveMessage(getHud())).toBe('Stage up! Manhole');

    const timeLeft = round.state.timeLeft;
    stepFrames(30);
    expect(getHud().stageSeq).toBe(1);
    expect(round.state.status).toBe('running');
    expect(round.state.timeLeft).toBeLessThan(timeLeft);
  });

  it('gives a single cue naming the landing stage when one frame crosses two thresholds', () => {
    freshRound(23);
    eat(1);
    stepGame(DT);
    eat(200);
    stepGame(DT);
    expect(getHud()).toMatchObject({ tier: 3, stageSeq: 2, lastCue: 'stage' });
    expect(liveMessage(getHud())).toBe('Stage up! Crater');
  });

  it('clears with the round and shows again on the next first stage-up', () => {
    freshRound(23);
    eat(1);
    stepGame(DT);
    expect(getHud().stageSeq).toBe(1);

    resetGame();
    startRound();
    expect(getHud()).toMatchObject({ stageSeq: 0, lastCue: null });

    holeState.growth = { ...holeState.growth, radius: 0.01, score: 23 };
    eat(1);
    stepGame(DT);
    expect(getHud().stageSeq).toBe(1);
  });
});
