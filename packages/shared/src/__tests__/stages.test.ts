import { describe, expect, it } from 'vitest';
import { CLASS_ORDER, STAGES, classRank, easeRadius, stageAllows, stageForScore, stageRadius } from '../stages.js';
import { TIERS } from '../tiers.js';

describe('stageForScore', () => {
  it('lands on the highest stage at or below the score', () => {
    const scores = [-5, 0, 23, 24, 89, 90, 199, 200, 379, 380, 5000];
    expect(scores.map(stageForScore)).toEqual([0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
});

describe('stageAllows', () => {
  it('opens one more class per stage', () => {
    expect(stageAllows(0, 'small')).toBe(true);
    expect(stageAllows(0, 'medium')).toBe(false);
    expect(stageAllows(1, 'medium')).toBe(true);
    expect(stageAllows(1, 'large')).toBe(false);
    expect(stageAllows(2, 'large')).toBe(true);
    expect(stageAllows(2, 'huge')).toBe(false);
    expect(stageAllows(3, 'huge')).toBe(true);
    expect(stageAllows(3, 'tower')).toBe(false);
    expect(stageAllows(4, 'tower')).toBe(true);
  });

  it('lets only the last stage take a class not in the list yet', () => {
    expect(stageAllows(4, 'building')).toBe(true);
    expect(stageAllows(3, 'building')).toBe(false);
  });

  it('allows nothing for a stage outside 0..4', () => {
    expect(stageAllows(-1, 'small')).toBe(false);
    expect(stageAllows(5, 'small')).toBe(false);
  });
});

describe('classRank', () => {
  it('follows CLASS_ORDER and is infinite for unknown names', () => {
    expect(CLASS_ORDER).toEqual(['small', 'medium', 'large', 'huge', 'tower']);
    expect(classRank('small')).toBe(0);
    expect(classRank('huge')).toBe(3);
    expect(classRank('tower')).toBe(4);
    expect(classRank('building')).toBe(Number.POSITIVE_INFINITY);
  });
});

describe('STAGES', () => {
  it('has the five tier names with strictly increasing thresholds and radii', () => {
    expect(STAGES.map((s) => s.name)).toEqual(TIERS.map((t) => t.name));
    expect(STAGES.map((s) => s.threshold)).toEqual([0, 24, 90, 200, 380]);
    expect(STAGES.map((s) => s.radius)).toEqual([1.5, 2.0, 2.7, 3.8, 5.2]);
    STAGES.forEach((s, i) => {
      expect(s.index).toBe(i);
      if (i > 0) {
        expect(s.threshold).toBeGreaterThan(STAGES[i - 1]!.threshold);
        expect(s.radius).toBeGreaterThan(STAGES[i - 1]!.radius);
      }
    });
  });
});

describe('stageRadius', () => {
  it('reads the table and clamps outside 0..4', () => {
    expect(stageRadius(0)).toBe(1.5);
    expect(stageRadius(4)).toBe(5.2);
    expect(stageRadius(-1)).toBe(1.5);
    expect(stageRadius(9)).toBe(5.2);
  });
});

describe('easeRadius', () => {
  it('moves part of the way toward the target', () => {
    const next = easeRadius(1.5, 2.0, 1 / 60);
    expect(next).toBeGreaterThan(1.5);
    expect(next).toBeLessThan(2.0);
  });

  it('snaps to the target when within 0.002', () => {
    expect(easeRadius(1.999, 2.0, 1 / 60)).toBe(2.0);
    expect(easeRadius(2.0, 2.0, 1 / 60)).toBe(2.0);
  });

  it('never overshoots and reaches the target in about a second', () => {
    let r = 1.5;
    let frames = 0;
    while (r !== 2.0 && frames < 600) {
      const next = easeRadius(r, 2.0, 1 / 60);
      expect(next).toBeLessThanOrEqual(2.0);
      expect(next).toBeGreaterThan(r);
      r = next;
      frames += 1;
    }
    expect(frames).toBeLessThan(60);
    expect(frames).toBeGreaterThan(30);
  });
});
