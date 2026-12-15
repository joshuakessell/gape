import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { createRapierLoader } from '../physics/rapierLoader';

const PACKAGE = '@dimforge/rapier3d-compat';
const SRC = join(__dirname, '..');
const LOADER = join('physics', 'rapierLoader.ts');

describe('createRapierLoader', () => {
  it('retries after a failed import, initialises once and then serves the cache', async () => {
    const init = vi.fn(() => Promise.resolve());
    const engine = { init };
    const importer = vi
      .fn<() => Promise<{ default: typeof engine }>>()
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValue({ default: engine });
    const load = createRapierLoader(importer);

    await expect(load()).rejects.toThrow('network down');
    expect(await load()).toBe(engine);
    expect(init).toHaveBeenCalledTimes(1);
    expect(await load()).toBe(engine);
    expect(importer).toHaveBeenCalledTimes(2);
  });
});

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

// Statements that name the engine package, with any multi-line import clause kept whole.
function mentions(text: string): string[] {
  const statement = new RegExp(`(?:import|export)[^;'"]*?['"]${PACKAGE}['"]|import\\(\\s*['"]${PACKAGE}['"]\\s*\\)`, 'g');
  return text.replace(/\/\/.*$/gm, '').match(statement) ?? [];
}

describe('engine import guard', () => {
  const files = sourceFiles(SRC);

  it('finds the client source', () => {
    expect(files.length).toBeGreaterThan(20);
  });

  it('only type-imports the engine package outside the loader', () => {
    for (const file of files) {
      if (relative(SRC, file) === LOADER) continue;
      const values = mentions(readFileSync(file, 'utf8')).filter((s) => !/^import\s+type\b/.test(s));
      expect(values, relative(SRC, file)).toEqual([]);
    }
  });

  it('keeps the one dynamic import inside the loader', () => {
    const dynamic = files.filter((f) => mentions(readFileSync(f, 'utf8')).some((s) => s.startsWith('import(')));
    expect(dynamic.map((f) => relative(SRC, f))).toEqual([LOADER]);
  });
});
