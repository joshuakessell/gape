// Balance harness (not a test file): a greedy player bot plus a runner that steps the real game loop
// and samples every hole's score on a fixed clock, so rival pace can be compared with a good player's.
import { DEFAULT_RIVAL_CONFIG, type HoleCore, type RivalConfig, STAGES, classRank, mulberry32 } from '@gape/shared';
import { MANIFEST } from '../content/manifest';
import { stepGame } from '../game/gameLoop';
import { rivals } from '../game/holes';
import { POSE_STRIDE, placedProps, poses, propPhases } from '../game/propsRuntime';
import { setRivalConfig } from '../game/rivalTuning';
import { round, startRound } from '../game/session';
import { holeState } from '../holeState';

const DT = 1 / 60;
const DEFS = new Map(MANIFEST.props.map((d) => [d.id, d]));
const RANK = placedProps.map((p) => classRank(DEFS.get(p.defId)?.class ?? ''));
const FOOT = placedProps.map((p) => DEFS.get(p.defId)?.footprintRadius ?? 0);

/** Seconds into the round at which every score is sampled. */
export const SAMPLE_TIMES = [15, 30, 45, 60] as const;

/** One bot run: the scores at each sample time and when (if ever) the player was swallowed. */
export interface Curve {
  bot: number[];
  /** The rivals' scores at each sample time, best first. */
  rivals: number[][];
  /** Round seconds at which the player was swallowed, or null. */
  swallowedAt: number | null;
  stage: number;
}

/** The pick among the nearest k swallowable props; k = 1 is the pure greedy bot, more varies a run by seed. */
function pickTarget(rng: () => number, k: number): { x: number; z: number } | null {
  const reach = STAGES[holeState.growth.tier]!.maxClassRank;
  const near: { d: number; x: number; z: number }[] = [];
  for (const p of placedProps) {
    if (propPhases.get(p.uid) !== 'rest' || RANK[p.uid]! > reach || FOOT[p.uid]! > holeState.growth.radius) continue;
    const x = poses[p.uid * POSE_STRIDE]!;
    const z = poses[p.uid * POSE_STRIDE + 2]!;
    near.push({ d: Math.hypot(x - holeState.pos.x, z - holeState.pos.z), x, z });
  }
  near.sort((a, b) => a.d - b.d);
  return near[Math.floor(rng() * Math.min(k, near.length))] ?? null;
}

/** The bot's state: its pick stream, how many nearest props it chooses among, and its current target. */
interface Bot {
  rng: () => number;
  k: number;
  target: { x: number; z: number } | null;
}

/** Re-aim the bot every 0.25 s at a nearby prop, at full player speed. */
function steerBot(frame: number, bot: Bot): void {
  if (frame % 15 === 0 || bot.target === null) bot.target = pickTarget(bot.rng, bot.k);
  holeState.target = bot.target;
}

const scoreOf = (h: HoleCore): number => h.growth.score;

/** Play one 60 s round with the bot (pick seed, and k nearest props it chooses among) against the rivals of `config` and sample the scores. */
export function runBot(bot: { seed: number; k: number }, config: Readonly<RivalConfig> = DEFAULT_RIVAL_CONFIG): Curve {
  setRivalConfig({ ...config });
  startRound();
  const state: Bot = { rng: mulberry32(bot.seed), k: bot.k, target: null };
  const out: Curve = { bot: [], rivals: [], swallowedAt: null, stage: 0 };
  const total = SAMPLE_TIMES[SAMPLE_TIMES.length - 1]! * 60;
  for (let f = 1; f <= total && round.state.status === 'running'; f++) {
    steerBot(f, state);
    stepGame(DT);
    if (f % 60 === 0 && (SAMPLE_TIMES as readonly number[]).includes(f / 60)) sample(out);
  }
  if (round.state.endReason === 'swallowed') out.swallowedAt = round.state.elapsed;
  out.stage = holeState.growth.tier;
  holeState.target = null;
  padCurve(out);
  round.state = { ...round.state, status: 'ended' };
  return out;
}

/** A run cut short (swallowed, or ended) keeps its last scores for the samples it never reached. */
function padCurve(out: Curve): void {
  while (out.bot.length < SAMPLE_TIMES.length) sample(out);
}

function sample(out: Curve): void {
  out.bot.push(scoreOf(holeState));
  out.rivals.push(rivals.map(scoreOf).sort((a, b) => b - a));
}


/** The middle value of a list (the mean of the two middle values when the count is even). */
export function median(values: readonly number[]): number {
  const v = [...values].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid]! : (v[mid - 1]! + v[mid]!) / 2;
}

/** Pace of the rivals against the bot at sample index i (0 is 15 s, 1 is 30 s): median rival score over median bot score. */
export function paceRatio(curves: readonly Curve[], i: number): number {
  const rivalScores = curves.flatMap((c) => c.rivals[i] ?? []);
  return median(rivalScores) / Math.max(1, median(curves.map((c) => c.bot[i]!)));
}
