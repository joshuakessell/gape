import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stepGame } from '../game/gameLoop';
import {
  getEpoch,
  noteExtension,
  pauseGame,
  publishHud,
  resetGame,
  resumeGame,
  round,
  startRound,
  subscribeSessionEvents,
  toTitle,
} from '../game/session';
import { getHud } from '../game/store';
import { liveMessage } from '../ui/format';
import { holeState } from '../holeState';

const DT = 1 / 32;

function steps(n: number): void {
  for (let i = 0; i < n; i++) stepGame(DT);
}

function stepUntilResults(): void {
  for (let i = 0; i < 4000 && getHud().screen !== 'results'; i++) stepGame(DT);
}

beforeEach(() => {
  resetGame();
  publishHud();
});

describe('pause', () => {
  it('freezes the round to the bit and resumes with at most MAX_DT', () => {
    startRound();
    steps(10);
    pauseGame('manual');
    expect(getHud()).toMatchObject({ screen: 'paused', pauseReason: 'manual' });
    const state = structuredClone(round.state);
    const pos = structuredClone(holeState.pos);
    const growth = structuredClone(holeState.growth);
    steps(100);
    expect(round.state).toEqual(state);
    expect(holeState.pos).toEqual(pos);
    expect(holeState.growth).toEqual(growth);

    resumeGame();
    expect(getHud().screen).toBe('playing');
    const before = round.state.timeLeft;
    stepGame(10);
    expect(round.state.timeLeft).toBe(before - 0.05);
  });

  it('does not repeat the last cue to the live region after a resume', () => {
    startRound();
    noteExtension(1);
    publishHud();
    expect(liveMessage(getHud())).toBe('Goal reached, plus 20 seconds');
    pauseGame('manual');
    expect(liveMessage(getHud())).toBe('');
    resumeGame();
    expect(liveMessage(getHud())).toBe('');
    noteExtension(1);
    publishHud();
    expect(liveMessage(getHud())).toBe('Goal reached, plus 20 seconds');
  });

  it('ignores pause and resume when they do not match the screen', () => {
    const title = round.state;
    pauseGame('manual');
    expect(round.state).toBe(title);

    startRound();
    const running = round.state;
    resumeGame();
    expect(round.state).toBe(running);

    pauseGame('manual');
    resumeGame();
    const resumed = round.state;
    resumeGame();
    expect(round.state).toBe(resumed);

    stepUntilResults();
    const ended = round.state;
    pauseGame('manual');
    expect(round.state).toBe(ended);
  });

  it('quits to Title from Pause through one full reset', () => {
    startRound();
    holeState.growth = { ...holeState.growth, score: 12 };
    steps(10);
    pauseGame('manual');
    const epoch = getEpoch();
    toTitle();
    expect(getHud()).toMatchObject({ screen: 'title', score: 0, pauseReason: null });
    expect(round.state.timeLeft).toBe(60);
    expect(getEpoch()).toBe(epoch + 1);
    toTitle();
    expect(getEpoch()).toBe(epoch + 1);
  });
});

describe('page and keyboard events', () => {
  let doc: EventTarget & { visibilityState: string };
  let win: EventTarget;

  beforeEach(() => {
    doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
    win = new EventTarget();
    vi.stubGlobal('document', doc);
    vi.stubGlobal('window', win);
  });

  afterEach(() => vi.unstubAllGlobals());

  function key(code: string, repeat = false, keyName = ''): void {
    win.dispatchEvent(Object.assign(new Event('keydown'), { code, key: keyName, repeat }));
  }

  function setVisibility(state: string): void {
    doc.visibilityState = state;
    doc.dispatchEvent(new Event('visibilitychange'));
  }

  it('auto-pauses on hide, never auto-resumes, and toggles on Escape and P', () => {
    const cleanup = subscribeSessionEvents();
    startRound();
    setVisibility('hidden');
    expect(getHud()).toMatchObject({ screen: 'paused', pauseReason: 'hidden' });
    setVisibility('visible');
    expect(getHud().screen).toBe('paused');

    key('Escape');
    expect(getHud().screen).toBe('playing');
    key('KeyP');
    expect(getHud().screen).toBe('paused');
    key('KeyP', true);
    expect(getHud().screen).toBe('paused');

    key('', false, 'Escape');
    expect(getHud().screen).toBe('playing');
    key('', false, 'p');
    expect(getHud().screen).toBe('paused');

    cleanup();
    key('Escape');
    expect(getHud().screen).toBe('paused');
  });
});
