// Balance regression (see .planning/phases/04-rival-holes/04-BALANCE.md): at the default tuning the rivals are
// peers of a greedy player bot, not a swarm that out-eats it, and they cannot swallow the player in the opening.
// Real Rapier, real stepGame, fixed bot seeds; the bounds are loose around the measured values so a small
// retune passes while a return to the old runaway rivals (about 1.7x the bot, bot swallowed at 15 s) fails.
import { writeFileSync } from 'node:fs';
import { DEFAULT_RIVAL_CONFIG, OPENING_GRACE, stageForScore } from '@gape/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { setRivalConfig } from '../game/rivalTuning';
import { toTitle } from '../game/session';
import { type Curve, median, paceRatio, runBot } from './balanceBot';
import { bootPhysics } from './physicsKit';

/** Bot pick seeds and variety (k nearest props to choose among): a pure greedy bot and sloppier ones. */
const BOTS = [[1, 1], [2, 1], [3, 2], [4, 2], [5, 3], [6, 3]] as const;
const AT_15 = 0;
const AT_30 = 1;
const AT_60 = 3;

let curves: Curve[] = [];

beforeAll(async () => {
  await bootPhysics();
  curves = BOTS.map(([seed, k]) => runBot({ seed, k }));
  if (process.env.BALANCE_REPORT) {
    const row = (i: number) => `${median(curves.map((c) => c.bot[i]!))}|${median(curves.flatMap((c) => c.rivals[i] ?? []))}`;
    const swallowed = curves.map((c) => c.swallowedAt?.toFixed(0) ?? '-').join(',');
    writeFileSync(process.env.BALANCE_REPORT, `bot|rival medians 15/30/45/60: ${[0, 1, 2, 3].map(row).join(' ')} swallowedAt=${swallowed}`);
  }
}, 180_000);

afterAll(() => {
  toTitle();
  setRivalConfig({ ...DEFAULT_RIVAL_CONFIG, count: 0 });
});

describe('rival balance at the default tuning', () => {
  it('never swallows the greedy bot during the opening grace', () => {
    for (const c of curves) expect(c.swallowedAt === null || c.swallowedAt >= OPENING_GRACE).toBe(true);
  });

  it('keeps the rivals near the bot pace: 0.5x to 1.3x at 15 s, 0.6x to 1.3x at 30 s', () => {
    expect(paceRatio(curves, AT_15)).toBeGreaterThan(0.5);
    expect(paceRatio(curves, AT_15)).toBeLessThan(1.3);
    expect(paceRatio(curves, AT_30)).toBeGreaterThan(0.6);
    expect(paceRatio(curves, AT_30)).toBeLessThan(1.3);
  });

  it('still lets the best rival grow through at least two stages in a 60 s round', () => {
    const best = curves.map((c) => c.rivals[AT_60]![0]!);
    expect(stageForScore(median(best))).toBeGreaterThanOrEqual(2);
  });
});
