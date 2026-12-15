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
import type { HoleView } from '../physics/propBodies';
import { stepPhysics } from '../physics/world';
import { allPropsGone } from './propsRuntime';
import { noteExtension, noteStageUp, publishHud, round } from './session';

function holeView(dt: number): HoleView {
  const { pos, growth } = holeState;
  return { id: 0, x: pos.x, z: pos.z, radius: growth.radius, tier: growth.tier, dt };
}

// The drawn and physical opening glides to its stage's radius; a new object only when it moved.
function easeHoleRadius(dt: number): void {
  const { growth } = holeState;
  const radius = easeRadius(growth.radius, stageRadius(growth.tier), dt);
  if (radius !== growth.radius) holeState.growth = { ...growth, radius };
}

// Checked every running frame (one comparison when nothing is reached), and
// before tickRound, so a goal reached on the buzzer frame still extends it.
function applyBenchmarks(): void {
  const before = round.state.benchmarkIndex;
  round.state = applyScore(round.state, holeState.growth.score, DEFAULT_ROUND_CONFIG);
  noteExtension(round.state.benchmarkIndex - before);
  if (allPropsGone()) round.state = endRound(round.state, 'cleared');
}

/** The one simulation step per frame: move, physics, grow, benchmarks, tick, publish. Runs only mid-round. */
export function stepGame(rawDt: number): void {
  if (round.state.status !== 'running') return;
  const dt = clampDt(rawDt, MAX_DT);
  const speed = speedForRadius(holeState.growth.radius);
  holeState.pos = stepHole(holeState.pos, readMoveInput(), { speed, dt, bounds: PLAY_BOUNDS });
  easeHoleRadius(dt);
  const eaten = stepPhysics([holeView(dt)])[0] ?? 0;
  if (eaten > 0) holeState.growth = applyEaten(holeState.growth, eaten);
  applyBenchmarks();
  noteStageUp(holeState.growth.tier);
  round.state = tickRound(round.state, dt);
  publishHud();
}
