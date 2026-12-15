import { readdirSync, statSync } from 'node:fs';
import { join, parse } from 'node:path';
import { describe, expect, it } from 'vitest';

// On a case-insensitive filesystem (macOS default) `./Quality` can resolve to `quality.ts`
// before `Quality.tsx`, so two modules whose names differ only by case break the dev server
// there while CI on Linux stays green. Keep every module basename unique ignoring case.
const SRC = join(__dirname, '..');
const MODULE_EXT = /\.(m?[jt]sx?)$/;

function collisions(dir: string): string[] {
  const seen = new Map<string, string>();
  const found: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      found.push(...collisions(full));
      continue;
    }
    // Only modules imported without an extension resolve by name; `.css` and assets name theirs.
    if (!MODULE_EXT.test(entry)) continue;
    const key = parse(entry).name.toLowerCase();
    const prior = seen.get(key);
    if (prior && parse(prior).name !== parse(entry).name) found.push(join(dir, `${prior} vs ${entry}`));
    else seen.set(key, entry);
  }
  return found;
}

describe('source module names', () => {
  it('never differ only by letter case within a folder', () => {
    expect(collisions(SRC)).toEqual([]);
  });
});
