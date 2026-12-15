import {
  DEFAULT_ROUND_CONFIG,
  applyEaten,
  applyScore,
  clampDt,
  easeRadius,
  endRound,
  stageRadius,
  stepHole,
  tickRound,
} from '@gape/shared';
import { MAX_DT, PLAY_BOUNDS, holeState, speedForRadius } from '../holeState';
import { readMoveInput } from '../input/useHoleControls';
import { stepPhysics } from '../physics/world';
import { holeById, holeViews } from './holes';
import { applyHoleSwallows } from './holeSwallow';
import { allPropsGone } from './propsRuntime';
import { stepRivals } from './rivalSystem';
import { notePlaceIfEnded } from './holeEvents';
import { noteExtension, noteHoleCue, noteStageUp, publishHud, round } from './session';

// The drawn and physical opening glides to its stage's radius; a new object only when it moved.
function easeHoleRadius(dt: number): void {
  const { growth } = holeState;
  const radius = easeRadius(growth.radius, stageRadius(growth.tier), dt);
  if (radius !== growth.radius) holeState.growth = { ...growth, radius };
}

// Each hole's points from this frame's physics step, by hole id.
function applyPoints(scored: readonly number[]): void {
  for (let id = 0; id < scored.length; id++) {
    const points = scored[id]!;
    const hole = points > 0 ? holeById(String(id)) : undefined;
    if (hole) hole.growth = applyEaten(hole.growth, points);
  }
}

// Checked every running frame (one comparison when nothing is reached), and
// before tickRound, so a goal reached on the buzzer frame still extends it.
function applyBenchmarks(): void {
  const before = round.state.benchmarkIndex;
  round.state = applyScore(round.state, holeState.growth.score, DEFAULT_ROUND_CONFIG);
  noteExtension(round.state.benchmarkIndex - before);
  if (allPropsGone()) round.state = endRound(round.state, 'cleared');
}

/** The one simulation step per frame: move, rivals, physics, grow, hole swallows, benchmarks, tick, place, publish. Runs only mid-round. */
export function stepGame(rawDt: number): void {
  if (round.state.status !== 'running') return;
  const dt = clampDt(rawDt, MAX_DT);
  const speed = speedForRadius(holeState.growth.radius);
  holeState.pos = stepHole(holeState.pos, readMoveInput(), { speed, dt, bounds: PLAY_BOUNDS });
  stepRivals(dt);
  easeHoleRadius(dt);
  applyPoints(stepPhysics(holeViews(dt)));
  const swallowed = applyHoleSwallows(round.state.elapsed);
  applyBenchmarks();
  if (swallowed) noteHoleCue();
  noteStageUp(holeState.growth.tier);
  round.state = tickRound(round.state, dt);
  notePlaceIfEnded(round.state.status);
  publishHud();
}
