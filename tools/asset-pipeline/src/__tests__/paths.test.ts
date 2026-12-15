import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { resolveCliPath } from '../paths.js';

const saved = { init: process.env.INIT_CWD, event: process.env.npm_lifecycle_event };

afterEach(() => {
  for (const [key, value] of [['INIT_CWD', saved.init], ['npm_lifecycle_event', saved.event]] as const) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe('resolveCliPath', () => {
  it('uses the directory pnpm was run from when inside a package script', () => {
    process.env.INIT_CWD = '/work/repo';
    process.env.npm_lifecycle_event = 'convert';
    expect(resolveCliPath('raw')).toBe(resolve('/work/repo', 'raw'));
  });

  it('ignores a stale INIT_CWD outside a package script', () => {
    process.env.INIT_CWD = '/stale/elsewhere';
    delete process.env.npm_lifecycle_event;
    expect(resolveCliPath('raw')).toBe(resolve(process.cwd(), 'raw'));
  });

  it('leaves absolute paths alone', () => {
    process.env.INIT_CWD = '/work/repo';
    process.env.npm_lifecycle_event = 'convert';
    expect(resolveCliPath('/abs/raw')).toBe('/abs/raw');
  });
});
