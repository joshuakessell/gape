import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MANIFEST } from '../content/manifest';
import rawIndex from '../content/modelIndex.json';
import { MODELS, modelsFor, modelUrl, parseModelIndex } from '../content/models';

const MODELS_DIR = join(__dirname, '..', '..', 'public', 'models');
const TRIS_MAX: Record<string, number> = { small: 600, medium: 1_200, large: 2_500, huge: 4_000, tower: 6_000 };
const TOTAL_MAX = 8_000_000;
const MEAN_MAX = 100_000;

function withEntry(patch: Record<string, unknown>): unknown {
  const first = rawIndex.models[0] as Record<string, unknown>;
  return { version: 1, models: [{ ...first, ...patch }] };
}

describe('the bundled model index', () => {
  it('parses with at least 55 entries whose ids and files match their patterns', () => {
    expect(MODELS.length).toBeGreaterThanOrEqual(55);
    for (const m of MODELS) {
      expect(m.id).toMatch(/^[a-z0-9-]+$/);
      expect(m.file).toMatch(new RegExp(`^${m.id}\\.[0-9a-f]{8}\\.glb$`));
    }
  });

  it('gives every archetype a model and names only known archetypes', () => {
    const known = new Set(MANIFEST.props.map((p) => p.id));
    for (const id of known) expect(modelsFor(id).length, id).toBeGreaterThan(0);
    for (const m of MODELS) {
      for (const id of [m.archetype, ...m.alsoFor]) expect(known.has(id), `${m.id} -> ${id}`).toBe(true);
    }
  });

  it('lists shared and multi-model archetypes in index order', () => {
    expect(modelsFor('bigtree').map((m) => m.id)).toEqual(['medium-tree', 'large-oak']);
    expect(modelsFor('car')).toHaveLength(6);
    expect(modelsFor('no-such-archetype')).toEqual([]);
  });

  it('matches every committed file by size and content hash, with no orphan or missing file', () => {
    const onDisk = readdirSync(MODELS_DIR).filter((f) => f.endsWith('.glb'));
    expect([...onDisk].sort()).toEqual(MODELS.map((m) => m.file).sort());
    for (const m of MODELS) {
      const bytes = readFileSync(join(MODELS_DIR, m.file));
      expect(bytes.length, m.id).toBe(m.bytes);
      expect(createHash('sha256').update(bytes).digest('hex').slice(0, 8), m.id).toBe(m.file.split('.')[1]);
    }
  });

  it('stays inside the triangle, size and brightness budgets', () => {
    for (const m of MODELS) {
      expect(m.tris, m.id).toBeLessThanOrEqual(TRIS_MAX[m.class] ?? 0);
      if (m.lumaException === null) {
        expect(m.luma, m.id).toBeGreaterThanOrEqual(0.3);
        expect(m.luma, m.id).toBeLessThanOrEqual(0.85);
      }
    }
    const total = MODELS.reduce((sum, m) => sum + m.bytes, 0);
    expect(total).toBeLessThanOrEqual(TOTAL_MAX);
    expect(total / MODELS.length).toBeLessThanOrEqual(MEAN_MAX);
  });

  it('builds the URL from the validated file name under the base path', () => {
    const entry = MODELS[0];
    expect(modelUrl(entry as NonNullable<typeof entry>)).toBe(`/models/${entry?.file}`);
  });
});

describe('parseModelIndex', () => {
  it('accepts the bundled index', () => {
    expect(parseModelIndex(rawIndex)).toHaveLength(MODELS.length);
  });

  it.each([
    ['a path-traversal file name', { file: '../x.glb' }],
    ['an id with a slash', { id: 'a/b' }],
    ['a NaN in the bbox', { bbox: [1, Number.NaN, 1] }],
    ['an unknown fit mode', { fit: 'stretch' }],
    ['a non-positive bbox size', { bbox: [1, 0, 1] }],
    ['a non-boolean doubleSided', { doubleSided: 'yes' }],
    ['an infinite reach', { reach: Number.POSITIVE_INFINITY }],
    ['an unknown anchor', { anchor: 'middle' }],
  ])('rejects %s', (_name, patch) => {
    expect(() => parseModelIndex(withEntry(patch))).toThrow(/model index/);
  });

  it('rejects a repeated id and a wrong version', () => {
    const one = (withEntry({}) as { models: unknown[] }).models[0];
    expect(() => parseModelIndex({ version: 1, models: [one, one] })).toThrow(/repeated/);
    expect(() => parseModelIndex({ version: 2, models: [] })).toThrow(/shape/);
  });
});
