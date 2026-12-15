import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AssetListError, readAssetList, validateAssetList } from '../assetList.js';
import { DEFAULT_LIST } from '../paths.js';

const GOOD = { id: 'sedan', src: 'sedan.glb', archetype: 'car', class: 'large', yaw: 0 };

function list(...rows: Record<string, unknown>[]): unknown {
  return { version: 1, assets: rows };
}

function problemsOf(raw: unknown): string[] {
  try {
    validateAssetList(raw);
  } catch (err) {
    expect(err).toBeInstanceOf(AssetListError);
    return [...(err as AssetListError).problems];
  }
  return [];
}

describe('validateAssetList', () => {
  it('accepts the committed assets.json', () => {
    expect(() => validateAssetList(JSON.parse(readFileSync(DEFAULT_LIST, 'utf8')))).not.toThrow();
  });

  it('accepts a row using every optional field', () => {
    const full = { ...GOOD, tris: 1000, tex: 128, fit: 'height', anchor: 'base', alsoFor: ['taxi'], doubleSided: true, lumaException: 'darkest texture', saturation: 0.2 };
    expect(problemsOf(list(full))).toEqual([]);
  });

  const bad: [string, Record<string, unknown>, string][] = [
    ['id with an uppercase letter', { id: 'Sedan' }, 'id'],
    ['id with a dot', { id: 'sed.an' }, 'id'],
    ['id with a slash', { id: 'a/b' }, 'id'],
    ['src with a forward slash', { src: 'a/sedan.glb' }, 'src'],
    ['src with a backslash', { src: 'a\\sedan.glb' }, 'src'],
    ['src with two dots', { src: '..sedan.glb' }, 'src'],
    ['an unknown class', { class: 'giant' }, 'class'],
    ['yaw 45', { yaw: 45 }, 'yaw'],
    ['tris 0', { tris: 0 }, 'tris'],
    ['tris 12.5', { tris: 12.5 }, 'tris'],
    ['tris above the class ceiling', { tris: 2501 }, 'tris'],
    ['tex 300', { tex: 300 }, 'tex'],
    ['fit stretch', { fit: 'stretch' }, 'fit'],
    ['anchor top', { anchor: 'top' }, 'anchor'],
    ['an empty archetype', { archetype: '' }, 'archetype'],
    ['alsoFor naming the own archetype', { alsoFor: ['car'] }, 'alsoFor'],
    ['alsoFor repeating an entry', { alsoFor: ['taxi', 'taxi'] }, 'alsoFor'],
    ['an empty lumaException', { lumaException: '' }, 'lumaException'],
    ['a non-string lumaException', { lumaException: true }, 'lumaException'],
    ['a non-boolean doubleSided', { doubleSided: 'yes' }, 'doubleSided'],
    ['a negative saturation', { saturation: -0.1 }, 'saturation'],
    ['a saturation above 2', { saturation: 2.5 }, 'saturation'],
    ['a non-number saturation', { saturation: 'grey' }, 'saturation'],
  ];

  it.each(bad)('rejects %s, naming the row and the field', (_name, patch, field) => {
    const problems = problemsOf(list({ ...GOOD, ...patch }));
    expect(problems.length).toBeGreaterThan(0);
    expect(problems[0]).toContain(field);
    expect(problems[0]).toContain(`row "${(patch.id as string | undefined) ?? 'sedan'}"`);
  });

  it.each(['doublesided', 'lumaexception', 'saturaton', 'alsofor', 'tri'])('rejects the misspelt field %s instead of ignoring it', (key) => {
    const problems = problemsOf(list({ ...GOOD, [key]: true }));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(`unknown field "${key}"`);
    expect(problems[0]).toContain('row "sedan"');
  });

  it('names a row without an id by its position', () => {
    expect(problemsOf(list(GOOD, { ...GOOD, id: undefined }))[0]).toContain('row #2');
  });

  it('rejects duplicate ids, a wrong version and a non-array assets field', () => {
    expect(problemsOf(list(GOOD, GOOD))[0]).toContain('sedan');
    expect(problemsOf({ version: 2, assets: [] })[0]).toContain('version');
    expect(problemsOf({ version: 1, assets: {} })[0]).toContain('assets');
  });

  it('reports three different bad rows in one error', () => {
    const raw = list({ ...GOOD, id: 'a', yaw: 45 }, { ...GOOD, id: 'b', class: 'giant' }, { ...GOOD, id: 'c', tex: 300 });
    expect(problemsOf(raw)).toHaveLength(3);
    try {
      validateAssetList(raw);
    } catch (err) {
      const message = (err as Error).message;
      expect(['"a"', '"b"', '"c"'].every((id) => message.includes(id))).toBe(true);
    }
  });

  it('readAssetList reports unreadable JSON as an AssetListError', async () => {
    await expect(readAssetList('/nonexistent/assets.json')).rejects.toBeInstanceOf(AssetListError);
  });
});
