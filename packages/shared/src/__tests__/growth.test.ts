import { describe, expect, it } from 'vitest';
import { applyEaten, initialGrowth } from '../growth.js';

describe('growth', () => {
  it('starts at the given radius, tier 0, zero score', () => {
    expect(initialGrowth(1.5)).toEqual({ radius: 1.5, score: 0, tier: 0 });
  });

  it('adds points and leaves the radius for the loop to ease', () => {
    const s = applyEaten(initialGrowth(1.5), 3);
    expect(s).toEqual({ radius: 1.5, score: 3, tier: 0 });
  });

  it('advances the tier on the score threshold, not on item count', () => {
    expect(applyEaten({ radius: 1.5, score: 22, tier: 0 }, 1).tier).toBe(0);
    expect(applyEaten({ radius: 1.5, score: 23, tier: 0 }, 1).tier).toBe(1);
  });

  it('lands on the higher stage when one frame crosses two thresholds', () => {
    expect(applyEaten(initialGrowth(1.5), 100).tier).toBe(2);
  });

  it('never advances past the final tier', () => {
    let s = initialGrowth(1.5);
    for (let i = 0; i < 1000; i++) s = applyEaten(s, 1);
    expect(s.tier).toBe(4);
  });

  it('never lowers the tier', () => {
    expect(applyEaten({ radius: 5.2, score: 0, tier: 3 }, 0).tier).toBe(3);
  });
});
