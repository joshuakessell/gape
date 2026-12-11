import { clampDt, tickRound } from '@gape/shared';
import { MAX_DT } from '../holeState';
import { publishHud, round } from './session';
import { stepSwallow } from './swallowSystem';

/** The one simulation step per frame; does nothing unless the round is running. */
export function stepGame(rawDt: number): void {
  if (round.state.status !== 'running') return;
  const dt = clampDt(rawDt, MAX_DT);
  stepSwallow(dt);
  round.state = tickRound(round.state, dt);
  publishHud();
}
