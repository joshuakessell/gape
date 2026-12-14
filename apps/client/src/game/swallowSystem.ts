import { type Disc, type PlacedProp, type PropMotion, stepProp } from '@gape/shared';
import { MANIFEST } from '../content/manifest';
import { holeState } from '../holeState';
import { placedProps, propRuntime } from './propsRuntime';

const CONFIG = { sinkTime: 0.5, toppleTime: 0.4 };
const DEFS = new Map(MANIFEST.props.map((d) => [d.id, d]));
const NONE: readonly number[] = Object.freeze([]);

interface StepCtx {
  dt: number;
  hole: Disc;
}

function advanceProp(placed: PlacedProp, motion: PropMotion, ctx: StepCtx): number {
  const def = DEFS.get(placed.defId)!;
  const prop = { center: placed.pos, footprintRadius: def.footprintRadius, topple: def.topple };
  const res = stepProp(motion, { hole: ctx.hole, prop, dt: ctx.dt, config: CONFIG });
  motion.phase = res.phase;
  motion.t = res.t;
  return res.scored ? def.points : 0;
}

/** Advance every prop one frame; returns the points of each prop that finished sinking. */
export function stepSwallow(dt: number): readonly number[] {
  const ctx: StepCtx = { dt, hole: { center: holeState.pos, r: holeState.growth.radius } };
  let scored: number[] | null = null;
  for (const placed of placedProps) {
    const points = advanceProp(placed, propRuntime.get(placed.uid)!, ctx);
    if (points > 0) (scored ??= []).push(points);
  }
  return scored ?? NONE;
}
