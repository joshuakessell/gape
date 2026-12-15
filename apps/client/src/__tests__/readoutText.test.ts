import { describe, expect, it } from 'vitest';
import { formatReadout } from '../ui/readoutText';

describe('formatReadout', () => {
  it('puts timing, body counts and draw counts on one line', () => {
    const text = formatReadout(
      { stepMeanMs: 1.23, stepMaxMs: 4.56, aiMeanMs: 0.34, initMs: 789 },
      { live: 900, awake: 12 },
      { drawn: 140, culled: 760 },
    );
    expect(text).toBe('physics step 1.2 / 4.6 ms · ai 0.3 ms · init 789.0 ms · live 900 awake 12 · drawn 140 culled 760');
  });

  it('formats the zeros before boot without NaN', () => {
    const text = formatReadout({ stepMeanMs: 0, stepMaxMs: 0, aiMeanMs: 0, initMs: 0 }, { live: 0, awake: 0 }, { drawn: 0, culled: 0 });
    expect(text).toBe('physics step 0.0 / 0.0 ms · ai 0.0 ms · init 0.0 ms · live 0 awake 0 · drawn 0 culled 0');
    expect(text).not.toContain('NaN');
  });

  it('turns a non-finite value into zero rather than printing NaN', () => {
    const text = formatReadout({ stepMeanMs: NaN, stepMaxMs: Infinity, aiMeanMs: NaN, initMs: 5 }, { live: NaN, awake: 1 }, { drawn: 2, culled: NaN });
    expect(text).not.toMatch(/NaN|Infinity/);
    expect(text).toContain('ai 0.0 ms');
  });

  it('appends models loaded over total and the DPR tier when both are given', () => {
    const t = { stepMeanMs: 1.23, stepMaxMs: 4.56, aiMeanMs: 0.34, initMs: 789 };
    const bodies = { live: 900, awake: 12 };
    const draw = { drawn: 140, culled: 760, models: { ready: 41, total: 57 } };
    expect(formatReadout(t, bodies, { ...draw, dpr: 1.5 })).toBe(
      'physics step 1.2 / 4.6 ms · ai 0.3 ms · init 789.0 ms · live 900 awake 12 · drawn 140 culled 760 · models 41/57 dpr 1.5',
    );
    expect(formatReadout(t, bodies, { ...draw, dpr: 2 }).endsWith('dpr 2')).toBe(true);
    expect(formatReadout(t, bodies, { ...draw, dpr: 1.25 }).endsWith('dpr 1.25')).toBe(true);
  });

  it('prints zero for non-finite model counts and omits the segment when only one part is given', () => {
    const t = { stepMeanMs: 0, stepMaxMs: 0, aiMeanMs: 0, initMs: 0 };
    const bodies = { live: 0, awake: 0 };
    expect(formatReadout(t, bodies, { drawn: 0, culled: 0, models: { ready: NaN, total: 57 }, dpr: 2 })).toContain('models 0/57 dpr 2');
    expect(formatReadout(t, bodies, { drawn: 0, culled: 0, dpr: 2 })).not.toContain('models');
  });
});
