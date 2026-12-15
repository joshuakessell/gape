import { access, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { type AssetList, type AssetRow, AssetListError, readAssetList } from './assetList.js';
import { PIPELINE_VERSION } from './budgets.js';
import { convertModel, readRaw } from './convert.js';
import { type ModelEntry, pruneOutputs, readIndex, rowSha, sha256, writeIndex } from './outputs.js';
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

interface Context {
  options: RunOptions;
  only: ReadonlySet<string> | null;
  previous: ReadonlyMap<string, ModelEntry>;
}

interface Outcome {
  entry: ModelEntry | undefined;
  line: string;
  converted: boolean;
}

function describe(entry: ModelEntry): string {
  const kb = (entry.bytes / 1024).toFixed(1);
  return `${entry.id}: ${entry.tris} tris, ${kb} KB, luma ${entry.luma.toFixed(2)}, gain ${entry.gain.toFixed(2)}`;
}

function selection(list: AssetList, only: readonly string[] | undefined): ReadonlySet<string> | null {
  if (!only || only.length === 0) return null;
  const known = new Set(list.assets.map((r) => r.id));
  const unknown = only.filter((id) => !known.has(id));
  if (unknown.length > 0) throw new AssetListError(unknown.map((id) => `--only: no row with id "${id}"`));
  return new Set(only);
}

async function exists(file: string): Promise<boolean> {
  return access(file).then(() => true, () => false);
}

/** A malformed `file` in the index means "not up to date", not a crash. */
function safeJoin(dir: string, name: string): string {
  try {
    return insideDir(dir, name);
  } catch {
    return join(dir, '\0');
  }
}

async function upToDate(prev: ModelEntry | undefined, row: AssetRow, ctx: Context): Promise<boolean> {
  if (!prev || ctx.options.force) return false;
  const srcSha = sha256(await readRaw(row, ctx.options.srcDir));
  const same = prev.srcSha === srcSha && prev.rowSha === rowSha(row) && prev.pipeline === PIPELINE_VERSION;
  return same && exists(safeJoin(ctx.options.modelsDir, prev.file));
}

async function processRow(row: AssetRow, ctx: Context): Promise<Outcome> {
  const prev = ctx.previous.get(row.id);
  if (ctx.only && !ctx.only.has(row.id)) {
    return { entry: prev, line: `${row.id}: not selected${prev ? '' : ' (no existing entry, left out of the index)'}`, converted: false };
  }
  if (await upToDate(prev, row, ctx)) return { entry: prev, line: `${row.id}: unchanged, skipped`, converted: false };
  const { bytes, entry } = await convertModel({ row, srcDir: ctx.options.srcDir }).catch((err: unknown) => {
    throw new Error(`row "${row.id}": ${err instanceof Error ? err.message : String(err)}`);
  });
  await writeFile(insideDir(ctx.options.modelsDir, entry.file), bytes);
  return { entry, line: describe(entry), converted: true };
}

/** A partial run edits the existing index; with none (a mistyped --index) it would drop every other row. */
async function requireIndexForOnly(only: ReadonlySet<string> | null, indexFile: string): Promise<void> {
  if (only && !(await exists(indexFile))) {
    throw new Error(`--only needs the existing index, but ${indexFile} does not exist (check --index, or run convert without --only first)`);
  }
}

/** Prune unreferenced outputs, but never the files of a listed row that has no entry. */
function pruneStale(list: AssetList, models: readonly ModelEntry[], modelsDir: string): Promise<string[]> {
  const indexed = new Set(models.map((m) => m.id));
  return pruneOutputs(modelsDir, models, new Set(list.assets.map((r) => r.id).filter((id) => !indexed.has(id))));
}

/** The convert command: validate the list, convert what changed, write outputs, the index and prune. */
export async function runConvert(options: RunOptions): Promise<RunResult> {
  const list = await readAssetList(options.listFile);
  const only = selection(list, options.only);
  await requireIndexForOnly(only, options.indexFile);
  const previous = new Map((await readIndex(options.indexFile)).models.map((m) => [m.id, m]));
  await mkdir(options.modelsDir, { recursive: true });
  const ctx: Context = { options, only, previous };
  const outcomes: Outcome[] = [];
  for (const row of list.assets) outcomes.push(await processRow(row, ctx));
  const models = outcomes.flatMap((o) => (o.entry ? [o.entry] : []));
  await writeIndex(options.indexFile, models);
  const pruned = await pruneStale(list, models, options.modelsDir);
  const converted = outcomes.filter((o) => o.converted).length;
  const lines = [...outcomes.map((o) => o.line), ...pruned.map((name) => `${name}: pruned`)];
  const totalBytes = models.reduce((sum, m) => sum + m.bytes, 0);
  return { lines, converted, skipped: outcomes.length - converted, pruned: pruned.length, totalBytes, models };
}
