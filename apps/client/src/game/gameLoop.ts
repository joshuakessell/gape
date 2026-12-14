import { applyEaten, clampDt, stepHole, tickRound } from '@gape/shared';
import { HOLE_SPEED, MAX_DT, PLAY_BOUNDS, holeState } from '../holeState';
import { readMoveInput } from '../input/useHoleControls';
import { publishHud, round } from './session';
import { stepSwallow } from './swallowSystem';

/** The one simulation step per frame: move, swallow, grow, tick, publish. Runs only mid-round. */
export function stepGame(rawDt: number): void {
  if (round.state.status !== 'running') return;
  const dt = clampDt(rawDt, MAX_DT);
  holeState.pos = stepHole(holeState.pos, readMoveInput(), { speed: HOLE_SPEED, dt, bounds: PLAY_BOUNDS });
  for (const points of stepSwallow(dt)) holeState.growth = applyEaten(holeState.growth, points);
  round.state = tickRound(round.state, dt);
  publishHud();
}
