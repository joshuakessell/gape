import { copyFileSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { AssetList } from '../assetList.js';
import { checkOutputs } from '../check.js';
import type { ModelIndex } from '../outputs.js';
import { DEFAULT_INDEX, DEFAULT_LIST, DEFAULT_MODELS_DIR } from '../paths.js';
import { formatReport } from '../report.js';

const fullList = JSON.parse(readFileSync(DEFAULT_LIST, 'utf8')) as AssetList;
const fullIndex = JSON.parse(readFileSync(DEFAULT_INDEX, 'utf8')) as ModelIndex;
const dirs: string[] = [];

interface Copy {
  dir: string;
  list: AssetList;
  index: ModelIndex;
}

/** The first three committed models, copied into a temp directory with a matching list and index. */
function copyThree(): Copy {
  const dir = mkdtempSync(join(tmpdir(), 'gape-check-'));
  dirs.push(dir);
  const models = fullIndex.models.slice(0, 3).map((m) => ({ ...m }));
  for (const m of models) copyFileSync(join(DEFAULT_MODELS_DIR, m.file), join(dir, m.file));
  const ids = new Set(models.map((m) => m.id));
  return { dir, index: { version: 1, models }, list: { version: 1, assets: fullList.assets.filter((r) => ids.has(r.id)) } };
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('checkOutputs', () => {
  it('finds no problem in the committed list, index and models', () => {
    expect(checkOutputs({ list: fullList, index: fullIndex, modelsDir: DEFAULT_MODELS_DIR })).toEqual([]);
  });

  it('finds no problem in an intact copy', () => {
    const c = copyThree();
    expect(checkOutputs({ list: c.list, index: c.index, modelsDir: c.dir })).toEqual([]);
  });

  it('names a model whose content no longer matches its hashed name', () => {
    const c = copyThree();
    const first = c.index.models[0]!;
    const renamed = `${first.id}.00000000.glb`;
    renameSync(join(c.dir, first.file), join(c.dir, renamed));
    first.file = renamed;
    expect(checkOutputs({ list: c.list, index: c.index, modelsDir: c.dir })).toEqual([`${first.id}: content hash does not match the name ${renamed}`]);
  });

  it('names a model whose byte count differs from the index', () => {
    const c = copyThree();
    c.index.models[1]!.bytes += 1;
    expect(checkOutputs({ list: c.list, index: c.index, modelsDir: c.dir })).toEqual([
      `${c.index.models[1]!.id}: file is ${c.index.models[1]!.bytes - 1} bytes, the index says ${c.index.models[1]!.bytes}`,
    ]);
  });

  it('names an orphan file and a missing file', () => {
    const c = copyThree();
    writeFileSync(join(c.dir, 'stray.12345678.glb'), 'x');
    rmSync(join(c.dir, c.index.models[2]!.file));
    const problems = checkOutputs({ list: c.list, index: c.index, modelsDir: c.dir });
    expect(problems).toContain(`${c.index.models[2]!.id}: file ${c.index.models[2]!.file} is missing`);
    expect(problems).toContain('stray.12345678.glb: orphan file, no index entry references it');
    expect(problems).toHaveLength(2);
  });

  it('names a row with no entry and an entry with no row', () => {
    const c = copyThree();
    const dropped = c.list.assets.shift()!;
    c.list.assets.push({ ...dropped, id: 'extra-row', src: 'extra-row.glb' });
    const problems = checkOutputs({ list: c.list, index: c.index, modelsDir: c.dir });
    expect(problems).toContain(`${dropped.id}: index entry has no row in assets.json`);
    expect(problems).toContain('extra-row: row has no index entry (run convert)');
  });

  it('names a model above its class ceilings and a total above a lowered limit', () => {
    const c = copyThree();
    const m = c.index.models[0]!;
    m.tris = 601;
    m.bytes = 48_001;
    const problems = checkOutputs({ list: c.list, index: c.index, modelsDir: c.dir, limits: { totalBytesMax: 100 } });
    expect(problems.filter((p) => p.startsWith(`${m.id}: `)).some((p) => p.includes('601 tris'))).toBe(true);
    expect(problems.some((p) => p.includes('48001 bytes is over the small ceiling'))).toBe(true);
    expect(problems.some((p) => p.startsWith('total: ') && p.includes('over the 100 budget'))).toBe(true);
  });

  it('names a dark model without a luma exception and accepts one with it', () => {
    const c = copyThree();
    const m = c.index.models[1]!;
    m.luma = 0.25;
    const limits = { meanBytesMax: 1e9 };
    expect(checkOutputs({ list: c.list, index: c.index, modelsDir: c.dir, limits })).toEqual([
      `${m.id}: luma 0.25 is outside 0.3 to 0.85 (add a lumaException to the row)`,
    ]);
    m.lumaException = 'too dark by design';
    m.gain = 1.6;
    expect(checkOutputs({ list: c.list, index: c.index, modelsDir: c.dir, limits })).toEqual([]);
  });

  it('rejects a luma exception on a texture that is dark below the gain cap', () => {
    const c = copyThree();
    const m = c.index.models[1]!;
    Object.assign(m, { luma: 0.298, gain: 1.2, lumaException: 'luma 0.298 at the 1.6 gain cap' });
    const problems = checkOutputs({ list: c.list, index: c.index, modelsDir: c.dir });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(new RegExp(`^${m.id}: lumaException .* did not converge`));
  });

  it('names an entry whose row was edited after the last convert', () => {
    const c = copyThree();
    const row = c.list.assets[1]!;
    row.yaw = row.yaw === 90 ? 180 : 90;
    expect(checkOutputs({ list: c.list, index: c.index, modelsDir: c.dir })).toEqual([
      `${row.id}: row changed since the last convert (run convert)`,
    ]);
  });

  it('says so when the models directory does not exist instead of throwing', () => {
    const c = copyThree();
    const missing = join(c.dir, 'nowhere');
    const problems = checkOutputs({ list: c.list, index: c.index, modelsDir: missing });
    expect(problems[0]).toBe(`models directory ${missing} does not exist`);
    expect(problems.some((p) => p.endsWith('is missing'))).toBe(true);
  });
});

describe('formatReport', () => {
  it('gives one line per model with the yaw hint and the warnings', () => {
    const base = fullIndex.models[0]!;
    const entries = [
      { ...base, id: 'deep', bbox: [0.5, 1, 1] as [number, number, number], simplifyError: 0.2, tris: 400 },
      { ...base, id: 'fine' },
    ];
    const lines = formatReport(entries, { version: 1, assets: [{ ...fullList.assets[0]!, id: 'deep' }] });
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('yaw?');
    expect(lines[0]).toContain('warning: simplify error 0.200');
    expect(lines[0]).toContain('warning: 400 tris is over the');
    expect(lines[0]).toContain('400/');
    expect(lines[1]).not.toContain('yaw?');
    expect(lines[1]).not.toContain('warning');
  });
});
