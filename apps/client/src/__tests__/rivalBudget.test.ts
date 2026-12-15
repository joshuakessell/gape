// AI-04: rivals are cheap enough for a phone. The default 3 rivals and the stress 6 run through real
// stepGame frames; the time ceilings are loose (several times the desktop measurement) and only catch a
// quadratic loop or an allocation storm, while the awake and visited counts are deterministic.
import { DEFAULT_RIVAL_CONFIG } from '@gape/shared';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { readAiTiming, recordAi, resetAiTiming } from '../game/aiTiming';
import { stepGame } from '../game/gameLoop';
import { placedProps } from '../game/propsRuntime';
import { setRivalConfig } from '../game/rivalTuning';
import { pauseGame, resumeGame, round, startRound, toTitle } from '../game/session';
import { lastVisited } from '../physics/activeSet';
import { physicsStats, physicsTiming } from '../physics/world';
import { bootPhysics } from './physicsKit';

const DT = 1 / 60;
const WARM_UP = 60;
const MEASURED = 900;
const WINDOW = 60;
const PHYSICS_MEAN_MS = 4;
const AI_MEAN_MS = 1;
const FRAME_MEAN_MS = 6;
const AWAKE_PER_HOLE = 150;
const VISITED_PER_HOLE = 200;

beforeAll(bootPhysics);
afterEach(() => {
  if (round.state.status === 'paused') resumeGame();
  round.state = { ...round.state, status: 'ended' };
  toTitle();
  setRivalConfig({ ...DEFAULT_RIVAL_CONFIG, count: 0 });
  resetAiTiming();
});

interface Run {
  frames: number;
  frameMeanMs: number;
  physicsMeanMs: number;
  aiMeanMs: number;
  maxAwake: number;
  maxVisited: number;
}

const mean = (values: readonly number[]): number => values.reduce((sum, v) => sum + v, 0) / Math.max(values.length, 1);

// A step the budget counts: a swallowed player ends the round, so restart it and count only running frames.
function stepRunning(): number {
  if (round.state.status !== 'running') startRound();
  const began = performance.now();
  stepGame(DT);
  return performance.now() - began;
}

/** Run MEASURED real stepGame frames with this many rivals and report the means and the largest counts. */
function run(rivals: number): Run {
  setRivalConfig({ ...DEFAULT_RIVAL_CONFIG, count: rivals });
  startRound();
  for (let i = 0; i < WARM_UP; i++) stepRunning();
  resetAiTiming();
  const frameMs: number[] = [];
  const out = { physics: [] as number[], ai: [] as number[], maxAwake: 0, maxVisited: 0 };
  for (let i = 0; i < MEASURED; i++) {
    frameMs.push(stepRunning());
    out.maxAwake = Math.max(out.maxAwake, physicsStats().awake);
    out.maxVisited = Math.max(out.maxVisited, lastVisited());
    if (i % WINDOW === WINDOW - 1) {
      out.physics.push(physicsTiming().stepMeanMs);
      out.ai.push(readAiTiming().meanMs);
    }
  }
  return {
    frames: frameMs.length,
    frameMeanMs: mean(frameMs),
    physicsMeanMs: mean(out.physics),
    aiMeanMs: mean(out.ai),
    maxAwake: out.maxAwake,
    maxVisited: out.maxVisited,
  };
}

describe('aiTiming', () => {
  it('means and maxes the recorded samples and counts them', () => {
    resetAiTiming();
    [1, 2, 6].forEach(recordAi);
    expect(readAiTiming()).toEqual({ meanMs: 3, maxMs: 6, frames: 3 });
    resetAiTiming();
    expect(readAiTiming()).toEqual({ meanMs: 0, maxMs: 0, frames: 0 });
  });

  it('keeps a 60-sample window while frames keeps counting', () => {
    resetAiTiming();
    for (let i = 0; i < 100; i++) recordAi(10);
    for (let i = 0; i < 60; i++) recordAi(2);
    expect(readAiTiming()).toMatchObject({ meanMs: 2, maxMs: 2, frames: 160 });
  });
});

describe('rival AI samples', () => {
  it('records one sample per running frame and none while paused', () => {
    setRivalConfig({ ...DEFAULT_RIVAL_CONFIG, count: 3 });
    startRound();
    resetAiTiming();
    stepGame(DT);
    expect(readAiTiming().frames).toBe(1);
    pauseGame('manual');
    stepGame(DT);
    expect(readAiTiming().frames).toBe(1);
  });
});

describe('rival budget through real stepGame frames', () => {
  it.each([3, 6])('holds the physics, AI and frame budgets with %i rivals', (rivals) => {
    const r = run(rivals);
    const half = placedProps.length / 2;
    expect(r.frames).toBe(MEASURED);
    expect(r.physicsMeanMs).toBeLessThanOrEqual(PHYSICS_MEAN_MS);
    expect(r.aiMeanMs).toBeLessThanOrEqual(AI_MEAN_MS);
    expect(r.frameMeanMs).toBeLessThanOrEqual(FRAME_MEAN_MS);
    expect(r.maxAwake).toBeLessThanOrEqual(Math.min(AWAKE_PER_HOLE * (1 + rivals), half));
    expect(r.maxVisited).toBeLessThanOrEqual(Math.min(VISITED_PER_HOLE * (1 + rivals), half));
    expect(r.maxVisited).toBeLessThan(half);
  }, 30_000);
});
