import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { AssetRow } from '../assetList.js';
import { contentName, readIndex } from '../outputs.js';
import { runConvert } from '../run.js';
import { type Fixture, ROW, makeFixture, runOptions, writeList, writeRaw } from './fixtures.js';

const OTHER: AssetRow = { id: 'other', src: 'other.glb', archetype: 'thing', class: 'small', yaw: 0 };

async function twoModels(): Promise<Fixture> {
  const fx = await makeFixture();
  await writeRaw(fx, ROW.src);
  await writeRaw(fx, OTHER.src, { grey: 90 });
  await writeList(fx, [ROW, OTHER]);
  await runConvert(runOptions(fx));
  return fx;
}

const indexText = (fx: Fixture): Promise<string> => readFile(fx.indexFile, 'utf8');

describe('contentName', () => {
  it('is <id>.<8 hex>.glb and depends only on the bytes', () => {
    const a = contentName('x', new Uint8Array([1, 2, 3]));
    expect(a).toMatch(/^x\.[0-9a-f]{8}\.glb$/);
    expect(contentName('x', new Uint8Array([1, 2, 3]))).toBe(a);
    expect(contentName('x', new Uint8Array([1, 2, 4]))).not.toBe(a);
  });
});

describe('repeatable runs', () => {
  it('converts nothing the second time and leaves the index byte-identical', async () => {
    const fx = await twoModels();
    const before = await indexText(fx);
    const again = await runConvert(runOptions(fx));
    expect([again.converted, again.skipped, again.pruned]).toEqual([0, 2, 0]);
    expect(await indexText(fx)).toBe(before);
  });

  it('reconverts only the row whose yaw changed', async () => {
    const fx = await twoModels();
    await writeList(fx, [{ ...ROW, yaw: 180 }, OTHER]);
    const run = await runConvert(runOptions(fx));
    expect([run.converted, run.skipped]).toEqual([1, 1]);
    expect(run.lines[0]).not.toContain('skipped');
  });

  it('reconverts only the row whose raw file changed', async () => {
    const fx = await twoModels();
    await writeRaw(fx, OTHER.src, { grey: 200 });
    const run = await runConvert(runOptions(fx));
    expect([run.converted, run.skipped]).toEqual([1, 1]);
    expect(run.lines[1]).not.toContain('skipped');
  });

  it('--only converts just the named id and keeps the other entries', async () => {
    const fx = await twoModels();
    const otherBefore = (await readIndex(fx.indexFile)).models[1];
    await writeList(fx, [{ ...ROW, yaw: 180 }, { ...OTHER, yaw: 90 }]);
    const run = await runConvert(runOptions(fx, { only: ['blob'] }));
    expect(run.converted).toBe(1);
    expect((await readIndex(fx.indexFile)).models[1]).toEqual(otherBefore);
    await expect(runConvert(runOptions(fx, { only: ['nope'] }))).rejects.toThrow(/nope/);
  });

  it('--force reconverts rows that are unchanged', async () => {
    const fx = await twoModels();
    const run = await runConvert(runOptions(fx, { force: true }));
    expect([run.converted, run.skipped]).toEqual([2, 0]);
  });

  it('names the row when its raw file is missing', async () => {
    const fx = await twoModels();
    await writeList(fx, [ROW, { ...OTHER, id: 'ghost', src: 'ghost.glb' }]);
    await expect(runConvert(runOptions(fx))).rejects.toThrow(/row "ghost".*ghost\.glb/);
  });
});

describe('the index file', () => {
  it('is written through a temp file that is gone afterwards', async () => {
    const fx = await twoModels();
    expect(await readdir(join(fx.indexFile, '..'))).not.toContain('index.json.tmp');
    expect((await readIndex(fx.indexFile)).models).toHaveLength(2);
  });

  it('reads a missing file as empty but refuses truncated JSON and a wrong shape, naming the file', async () => {
    const fx = await twoModels();
    await rm(fx.indexFile);
    expect((await readIndex(fx.indexFile)).models).toEqual([]);
    await writeFile(fx.indexFile, '{"version":1,"models":[{"id":"a"');
    await expect(readIndex(fx.indexFile)).rejects.toThrow(/index .*index\.json is not valid JSON/);
    await writeFile(fx.indexFile, JSON.stringify({ version: 1, models: {} }));
    await expect(readIndex(fx.indexFile)).rejects.toThrow(/is not a model index/);
    await writeFile(fx.indexFile, JSON.stringify({ version: 1, models: [{ id: 'a' }] }));
    await expect(readIndex(fx.indexFile)).rejects.toThrow(/is not a model index/);
  });

  it('reconverts a row whose entry has a malformed file name instead of crashing', async () => {
    const fx = await twoModels();
    const index = await readIndex(fx.indexFile);
    index.models[0]!.file = '../../escape.glb';
    await writeFile(fx.indexFile, JSON.stringify(index));
    const run = await runConvert(runOptions(fx));
    expect([run.converted, run.skipped]).toEqual([1, 1]);
  });
});

describe('pruning', () => {
  it('deletes only unreferenced files named like outputs', async () => {
    const fx = await twoModels();
    await writeFile(join(fx.modelsDir, 'old-thing.0123abcd.glb'), 'stale');
    await writeFile(join(fx.modelsDir, 'notes.txt'), 'keep');
    await writeFile(join(fx.modelsDir, 'README.md'), 'keep');
    await mkdir(join(fx.modelsDir, 'sub'));
    await writeFile(join(fx.modelsDir, 'sub', 'inner.01234567.glb'), 'keep');
    await mkdir(join(fx.modelsDir, 'dirlike.01234567.glb'));
    const run = await runConvert(runOptions(fx));
    expect(run.pruned).toBe(1);
    const names = await readdir(fx.modelsDir);
    expect(names).not.toContain('old-thing.0123abcd.glb');
    expect(names).toEqual(expect.arrayContaining(['notes.txt', 'README.md', 'sub', 'dirlike.01234567.glb']));
    expect((await readdir(join(fx.modelsDir, 'sub')))).toEqual(['inner.01234567.glb']);
  });

  it('--only with a missing index fails and deletes nothing', async () => {
    const fx = await twoModels();
    const before = await readdir(fx.modelsDir);
    await rm(fx.indexFile);
    await expect(runConvert(runOptions(fx, { only: ['blob'] }))).rejects.toThrow(/--only needs the existing index/);
    expect(await readdir(fx.modelsDir)).toEqual(before);
  });

  it('never deletes the file of a row that is in the list but has no index entry', async () => {
    const fx = await twoModels();
    const { models } = await readIndex(fx.indexFile);
    await writeFile(fx.indexFile, JSON.stringify({ version: 1, models: [models[0]] }));
    const run = await runConvert(runOptions(fx, { only: ['blob'] }));
    expect(run.pruned).toBe(0);
    expect(await readdir(fx.modelsDir)).toContain(models[1]!.file);
    expect(run.lines.some((l) => l.includes('no existing entry'))).toBe(true);
  });

  it('removes the entry and the file of a row dropped from the list', async () => {
    const fx = await twoModels();
    const { models } = await readIndex(fx.indexFile);
    await writeList(fx, [ROW]);
    const run = await runConvert(runOptions(fx));
    expect(run.pruned).toBe(1);
    expect((await readIndex(fx.indexFile)).models.map((m) => m.id)).toEqual(['blob']);
    expect(await readdir(fx.modelsDir)).toEqual([models[0]!.file]);
  });
});
