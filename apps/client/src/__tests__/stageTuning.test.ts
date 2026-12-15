import { type CityProp, type PropClass, type PropDef, CLASS_ORDER, DEFAULT_ROUND_CONFIG, STAGES, TIERS, benchmarkAt, circumscribedRadius, stageAllows } from '@gape/shared';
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

/**
 * Phase 2 supply on its 72 x 72 map, from the Phase 2 tuning (RESEARCH, Rebalancing against the stage table):
 * the points each class offered. The city must keep roughly the same points per unit area so the sweep rate,
 * and with it the round's pacing, stays close to Phase 2 on the bigger map.
 */
const PHASE2_POINTS: Record<'small' | 'medium' | 'large' | 'huge', number> = { small: 220, medium: 340, large: 240, huge: 250 };
const PHASE2_AREA = 72 * 72;
const DENSITY_LOW = 0.75;
const DENSITY_HIGH = 2;
const TOWER_POINTS = { min: 400, max: 1300 };
const PROP_COUNT = { min: 700, max: 1100 };

const cityArea = 2 * CITY.bounds.halfW * 2 * CITY.bounds.halfH;
const defOf = new Map(MANIFEST.props.map((d) => [d.id, d]));
const classOf = (p: CityProp): PropClass => defOf.get(p.defId)!.class;
const pointsOf = (cls: PropClass): number =>
  CITY.props.filter((p) => classOf(p) === cls).reduce((sum, p) => sum + defOf.get(p.defId)!.points, 0);

describe('city supply against the stage table and benchmark curve', () => {
  it.each(Object.entries(PHASE2_POINTS))('keeps %s points between 0.75x and 2x of Phase 2 density', (cls, phase2) => {
    const scaled = (phase2 * cityArea) / PHASE2_AREA;
    const points = pointsOf(cls as PropClass);
    expect(points).toBeGreaterThanOrEqual(DENSITY_LOW * scaled);
    expect(points).toBeLessThanOrEqual(DENSITY_HIGH * scaled);
  });

  it('holds 400 to 1300 points of towers', () => {
    expect(pointsOf('tower')).toBeGreaterThanOrEqual(TOWER_POINTS.min);
    expect(pointsOf('tower')).toBeLessThanOrEqual(TOWER_POINTS.max);
  });

  it('holds 700 to 1100 props, and enough points to reach the 13th benchmark', () => {
    expect(CITY.props.length).toBeGreaterThanOrEqual(PROP_COUNT.min);
    expect(CITY.props.length).toBeLessThanOrEqual(PROP_COUNT.max);
    expect(total(MANIFEST.props)).toBeGreaterThanOrEqual(benchmarkAt(13, DEFAULT_ROUND_CONFIG));
  });

  it('has an archetype and a placed prop in every size class', () => {
    for (const cls of CLASS_ORDER) {
      expect(MANIFEST.props.some((d) => d.class === cls), `${cls} archetype`).toBe(true);
      expect(CITY.props.some((p) => classOf(p) === cls), `${cls} placed`).toBe(true);
    }
  });
});

describe('something to eat and something bigger to aim for, everywhere', () => {
  const quadrants: Record<string, CityProp[]> = { '-x -z': [], '+x -z': [], '-x +z': [], '+x +z': [] };
  for (const p of CITY.props) quadrants[`${p.pos.x < 0 ? '-' : '+'}x ${p.pos.z < 0 ? '-' : '+'}z`]!.push(p);
  const count = (list: CityProp[], cls: PropClass): number => list.filter((p) => classOf(p) === cls).length;

  it.each(Object.entries(quadrants))('quadrant %s has 30 small props, 2 of each next rank and a tower', (_name, list) => {
    expect(count(list, 'small')).toBeGreaterThanOrEqual(30);
    for (const cls of ['medium', 'large', 'huge'] as const) expect(count(list, cls), cls).toBeGreaterThanOrEqual(2);
    expect(count(list, 'tower')).toBeGreaterThanOrEqual(1);
  });

  it('puts at least 20 small props within 20 units of the start', () => {
    const near = CITY.props.filter((p) => classOf(p) === 'small' && Math.hypot(p.pos.x, p.pos.z) <= 20);
    expect(near.length).toBeGreaterThanOrEqual(20);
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
