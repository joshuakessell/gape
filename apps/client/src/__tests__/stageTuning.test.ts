import { type PropDef, DEFAULT_ROUND_CONFIG, STAGES, TIERS, benchmarkAt, circumscribedRadius, stageAllows } from '@gape/shared';
import { describe, expect, it } from 'vitest';
import { CITY } from '../content/city';
import { MANIFEST } from '../content/manifest';
import { stepGame } from '../game/gameLoop';
import { resetGame, startRound } from '../game/session';
import { START_RADIUS, holeState } from '../holeState';

const placedCount = new Map<string, number>();
for (const p of CITY.props) placedCount.set(p.defId, (placedCount.get(p.defId) ?? 0) + 1);

/** Points available from these archetypes: each one's points times how many the city places. */
const total = (defs: PropDef[]): number => defs.reduce((sum, d) => sum + d.points * (placedCount.get(d.id) ?? 0), 0);
const allowedBy = (stage: number): PropDef[] => MANIFEST.props.filter((d) => stageAllows(stage, d.class));

describe('stage table against the real manifest', () => {
  it('has one stage per tier, starting at the start radius, strictly increasing', () => {
    expect(STAGES).toHaveLength(TIERS.length);
    expect(STAGES[0]!.radius).toBe(START_RADIUS);
    STAGES.slice(1).forEach((s, i) => {
      expect(s.threshold).toBeGreaterThan(STAGES[i]!.threshold);
      expect(s.radius).toBeGreaterThan(STAGES[i]!.radius);
    });
  });

  it('leaves at least twice the gap to the next threshold in each stage allowed classes', () => {
    STAGES.slice(0, -1).forEach((s, i) => {
      const gap = STAGES[i + 1]!.threshold - s.threshold;
      expect(total(allowedBy(i)) - s.threshold).toBeGreaterThanOrEqual(2 * gap);
    });
  });

  it('puts the last threshold within the benchmark curve and the points on the map', () => {
    const last = STAGES[STAGES.length - 1]!.threshold;
    expect(last).toBeLessThanOrEqual(benchmarkAt(10, DEFAULT_ROUND_CONFIG));
    expect(last).toBeLessThanOrEqual(total(MANIFEST.props));
  });

  it('allows every manifest class at some stage', () => {
    for (const def of MANIFEST.props) {
      expect(STAGES.some((s) => stageAllows(s.index, def.class))).toBe(true);
    }
  });

  it('opens at least 1.4 times wider than every prop the stage allows', () => {
    for (const s of STAGES) {
      for (const def of allowedBy(s.index)) {
        expect(s.radius).toBeGreaterThanOrEqual(1.4 * circumscribedRadius(def));
      }
    }
  });
});

describe('radius easing in the game loop', () => {
  it('glides to the new stage radius: past 1.95 after 30 frames, exactly 2.0 after 60', () => {
    resetGame();
    startRound();
    holeState.growth = { ...holeState.growth, tier: 1 };
    for (let i = 0; i < 30; i++) stepGame(1 / 60);
    expect(holeState.growth.radius).toBeGreaterThan(1.95);
    expect(holeState.growth.radius).toBeLessThan(2.0);
    for (let i = 0; i < 30; i++) stepGame(1 / 60);
    expect(holeState.growth.radius).toBe(2.0);
    resetGame();
  });
});
