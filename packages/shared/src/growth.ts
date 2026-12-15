import { stageForScore } from './stages.js';

/** Running state of one hole's score and growth. */
export interface GrowthState {
  radius: number;
  score: number;
  tier: number;
}

/** Fresh growth state at a starting radius. */
export function initialGrowth(radius: number): GrowthState {
  return { radius, score: 0, tier: 0 };
}

/**
 * Add a swallowed prop's points; the tier follows the score thresholds and never
 * drops. The radius is left alone: the game loop eases it toward the new stage.
 */
export function applyEaten(state: GrowthState, points: number): GrowthState {
  const score = state.score + points;
  return { radius: state.radius, score, tier: Math.max(state.tier, stageForScore(score)) };
}
