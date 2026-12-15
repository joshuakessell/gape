import type { PropClass } from './manifest.js';

/** One size stage: where it starts in points, how wide its opening is, and the largest class it can swallow. */
export interface Stage {
  index: number;
  name: string;
  /** Total score at which the hole reaches this stage. */
  threshold: number;
  /** Opening radius while the hole is at this stage. */
  radius: number;
  /** Highest size-class rank (see classRank) this stage can swallow. */
  maxClassRank: number;
}

/** The five stages: score thresholds, opening radii and class reach. Tuned after the phone playtest. */
export const STAGES: readonly Stage[] = [
  { index: 0, name: 'pothole', threshold: 0, radius: 1.5, maxClassRank: 0 },
  { index: 1, name: 'manhole', threshold: 24, radius: 2.0, maxClassRank: 1 },
  { index: 2, name: 'sinkhole', threshold: 90, radius: 2.7, maxClassRank: 2 },
  { index: 3, name: 'crater', threshold: 200, radius: 3.8, maxClassRank: 3 },
  { index: 4, name: 'abyss', threshold: 380, radius: 5.2, maxClassRank: Number.POSITIVE_INFINITY },
];

/** Size classes smallest to largest; a later phase adds bigger classes at the end. The tower comes last, so only Abyss swallows it. */
export const CLASS_ORDER: readonly PropClass[] = ['small', 'medium', 'large', 'huge', 'tower'];

/** Rank of a size class in CLASS_ORDER; Infinity for a name not in the list, so only the last stage takes it. */
export function classRank(cls: string): number {
  const at = (CLASS_ORDER as readonly string[]).indexOf(cls);
  return at < 0 ? Number.POSITIVE_INFINITY : at;
}

/** Highest stage whose threshold is at or below the score; stage 0 for anything lower. */
export function stageForScore(score: number): number {
  let stage = 0;
  for (const s of STAGES) if (score >= s.threshold) stage = s.index;
  return stage;
}

/** True when the stage can swallow a prop of this class; false for a stage outside the table. */
export function stageAllows(stage: number, cls: string): boolean {
  const s = STAGES[stage];
  return s !== undefined && classRank(cls) <= s.maxClassRank;
}

/** Opening radius of a stage, clamped into the table. */
export function stageRadius(stage: number): number {
  const last = STAGES.length - 1;
  return STAGES[Math.max(0, Math.min(last, stage))]!.radius;
}

/** Exponential approach rate: the gap closes by about 99% in half a second. */
export const EASE_RATE = 9;

/** Move a radius toward its target without overshoot; snaps once within 0.002. */
export function easeRadius(radius: number, target: number, dt: number): number {
  const next = target + (radius - target) * Math.exp(-dt * EASE_RATE);
  return Math.abs(next - target) < 0.002 ? target : next;
}
