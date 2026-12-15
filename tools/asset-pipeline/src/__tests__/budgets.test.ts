import { describe, expect, it } from 'vitest';
import {
  CLASS_BUDGETS,
  CLASS_NAMES,
  TEX_SIZES,
  TEXTURE_GAIN_MAX,
  TEXTURE_LUMA_MAX,
  TEXTURE_LUMA_MIN,
  TEXTURE_SATURATION,
} from '../budgets.js';

const ORDER = ['small', 'medium', 'large', 'huge', 'tower'] as const;

describe('class budgets', () => {
  it('lists the classes smallest first', () => {
    expect(CLASS_NAMES).toEqual([...ORDER]);
  });

  it('never decrease from small to tower and keep every default under its ceiling', () => {
    const budgets = ORDER.map((c) => CLASS_BUDGETS[c]);
    budgets.forEach((b, i) => {
      expect(b.tris).toBeLessThanOrEqual(b.trisMax);
      const prev = budgets[i - 1];
      if (!prev) return;
      expect(b.tris).toBeGreaterThanOrEqual(prev.tris);
      expect(b.trisMax).toBeGreaterThanOrEqual(prev.trisMax);
      expect(b.tex).toBeGreaterThanOrEqual(prev.tex);
      expect(b.bytesMax).toBeGreaterThanOrEqual(prev.bytesMax);
    });
  });

  it('matches the CONTEXT ceilings and texture sizes', () => {
    expect(ORDER.map((c) => CLASS_BUDGETS[c].trisMax)).toEqual([600, 1200, 2500, 4000, 6000]);
    expect(ORDER.map((c) => CLASS_BUDGETS[c].tex)).toEqual([256, 256, 512, 512, 512]);
    ORDER.forEach((c) => expect(TEX_SIZES).toContain(CLASS_BUDGETS[c].tex));
  });

  it('pins the UI-SPEC texture constants', () => {
    expect([TEXTURE_LUMA_MIN, TEXTURE_LUMA_MAX, TEXTURE_GAIN_MAX, TEXTURE_SATURATION]).toEqual([0.3, 0.85, 1.6, 1.15]);
  });
});
