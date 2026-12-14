import { DEFAULT_ROUND_CONFIG, applyEaten, applyScore, clampDt, endRound, stepHole, tickRound } from '@gape/shared';
import { HOLE_SPEED, MAX_DT, PLAY_BOUNDS, holeState } from '../holeState';
import { readMoveInput } from '../input/useHoleControls';
import { allPropsGone } from './propsRuntime';
import { noteExtension, publishHud, round } from './session';
import { stepSwallow } from './swallowSystem';

// Checked every running frame (one comparison when nothing is reached), and
// before tickRound, so a goal reached on the buzzer frame still extends it.
function applyBenchmarks(): void {
  const before = round.state.benchmarkIndex;
  round.state = applyScore(round.state, holeState.growth.score, DEFAULT_ROUND_CONFIG);
  noteExtension(round.state.benchmarkIndex - before);
  if (allPropsGone()) round.state = endRound(round.state, 'cleared');
}

/** The one simulation step per frame: move, swallow, grow, benchmarks, tick, publish. Runs only mid-round. */
export function stepGame(rawDt: number): void {
  if (round.state.status !== 'running') return;
  const dt = clampDt(rawDt, MAX_DT);
  holeState.pos = stepHole(holeState.pos, readMoveInput(), { speed: HOLE_SPEED, dt, bounds: PLAY_BOUNDS });
  for (const points of stepSwallow(dt)) holeState.growth = applyEaten(holeState.growth, points);
  applyBenchmarks();
  round.state = tickRound(round.state, dt);
  publishHud();
}
