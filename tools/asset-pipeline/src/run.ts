import { mkdir, writeFile } from 'node:fs/promises';
import { readAssetList } from './assetList.js';
import { convertModel } from './convert.js';
import { type ModelEntry, writeIndex } from './outputs.js';
import { insideDir } from './paths.js';

export interface RunOptions {
  listFile: string;
  srcDir: string;
  modelsDir: string;
  indexFile: string;
  only?: readonly string[];
  force?: boolean;
}

export interface RunResult {
  lines: string[];
  converted: number;
  skipped: number;
  pruned: number;
  totalBytes: number;
  models: ModelEntry[];
}

function describe(entry: ModelEntry): string {
  const kb = (entry.bytes / 1024).toFixed(1);
  return `${entry.id}: ${entry.tris} tris, ${kb} KB, luma ${entry.luma.toFixed(2)}, gain ${entry.gain.toFixed(2)}`;
}

/** The convert command: validate the list, convert each row, write outputs and the index. */
export async function runConvert(options: RunOptions): Promise<RunResult> {
  const list = await readAssetList(options.listFile);
  await mkdir(options.modelsDir, { recursive: true });
  const models: ModelEntry[] = [];
  const lines: string[] = [];
  for (const row of list.assets) {
    const { bytes, entry } = await convertModel({ row, srcDir: options.srcDir });
    await writeFile(insideDir(options.modelsDir, entry.file), bytes);
    models.push(entry);
    lines.push(describe(entry));
  }
  await writeIndex(options.indexFile, models);
  const totalBytes = models.reduce((sum, m) => sum + m.bytes, 0);
  return { lines, converted: models.length, skipped: 0, pruned: 0, totalBytes, models };
}
