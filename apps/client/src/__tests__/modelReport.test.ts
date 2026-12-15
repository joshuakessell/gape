import { describe, expect, it } from 'vitest';
import { FIT_FILL_WARN, ZONE_CONTRAST_WARN, type ReportRow, reportRows, warningsFor } from '../content/modelReport';
import { MODELS } from '../content/models';

const row = (patch: Partial<ReportRow>): ReportRow => ({
  archetype: 'car',
  model: 'sedan',
  fit: 'contain',
  fill: 0.9,
  zones: ['road'],
  contrast: 2,
  ...patch,
});

describe('reportRows', () => {
  const rows = reportRows();

  it('has one row per (archetype, model) pair', () => {
    const pairs = MODELS.reduce((sum, m) => sum + 1 + m.alsoFor.length, 0);
    expect(rows).toHaveLength(pairs);
  });

  it('keeps contain-fit fill in (0, 1] and contrast at 1 or more against every zone', () => {
    for (const r of rows) {
      expect(r.fill, `${r.archetype}/${r.model}`).toBeGreaterThan(0);
      if (r.fit === 'contain') expect(r.fill, `${r.archetype}/${r.model}`).toBeLessThanOrEqual(1 + 1e-9);
      if (r.contrast !== null) expect(r.contrast, `${r.archetype}/${r.model}`).toBeGreaterThanOrEqual(1);
    }
  });

  it('prints the table and its warnings only when MODEL_REPORT is 1, and never fails on a warning', () => {
    const lines = rows.map((r) => {
      const contrast = r.contrast === null ? '-' : r.contrast.toFixed(2);
      return `${r.archetype.padEnd(9)} ${r.model.padEnd(26)} ${r.fit.padEnd(7)} fill ${r.fill.toFixed(2)}  contrast ${contrast}`;
    });
    const warnings = rows.flatMap(warningsFor);
    if (process.env.MODEL_REPORT === '1') {
      console.info(['Model readability (fit fill and zone contrast)', ...lines, `${warnings.length} warning(s):`, ...warnings].join('\n'));
    }
    expect(warnings.every((w) => /fit fill|zone contrast/.test(w))).toBe(true);
  });
});

describe('warningsFor', () => {
  it('flags a fill under the limit and a contrast under the limit, and nothing else', () => {
    expect(warningsFor(row({}))).toEqual([]);
    expect(warningsFor(row({ fill: FIT_FILL_WARN, contrast: ZONE_CONTRAST_WARN }))).toEqual([]);
    expect(warningsFor(row({ fill: 0.5 }))).toEqual([expect.stringContaining('fit fill 0.50')]);
    expect(warningsFor(row({ contrast: 1.1 }))).toEqual([expect.stringContaining('zone contrast 1.10')]);
    expect(warningsFor(row({ fill: 0.5, contrast: 1.1 }))).toHaveLength(2);
    expect(warningsFor(row({ contrast: null }))).toEqual([]);
  });
});
