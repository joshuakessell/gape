import { existsSync, readFileSync, readdirSync } from 'node:fs';
import type { AssetList } from './assetList.js';
import {
  CLASS_BUDGETS,
  MEAN_BYTES_MAX,
  TEXTURE_GAIN_MAX,
  type ClassName,
  TEXTURE_LUMA_MAX,
  TEXTURE_LUMA_MIN,
  TOTAL_BYTES_MAX,
} from './budgets.js';
import { type ModelEntry, type ModelIndex, OUTPUT_NAME, rowSha, sha256 } from './outputs.js';
import { insideDir } from './paths.js';

export interface CheckLimits {
  totalBytesMax: number;
  meanBytesMax: number;
  lumaMin: number;
  lumaMax: number;
}

export const DEFAULT_LIMITS: CheckLimits = {
  totalBytesMax: TOTAL_BYTES_MAX,
  meanBytesMax: MEAN_BYTES_MAX,
  lumaMin: TEXTURE_LUMA_MIN,
  lumaMax: TEXTURE_LUMA_MAX,
};

export interface CheckInput {
  list: AssetList;
  index: ModelIndex;
  modelsDir: string;
  limits?: Partial<CheckLimits>;
}

function checkSets(list: AssetList, entries: readonly ModelEntry[]): string[] {
  const rows = new Set(list.assets.map((r) => r.id));
  const indexed = new Set(entries.map((e) => e.id));
  return [
    ...[...rows].filter((id) => !indexed.has(id)).map((id) => `${id}: row has no index entry (run convert)`),
    ...[...indexed].filter((id) => !rows.has(id)).map((id) => `${id}: index entry has no row in assets.json`),
  ];
}

/** An entry whose row was edited after the last convert still serves the old settings. */
function checkStale(list: AssetList, entries: readonly ModelEntry[]): string[] {
  const rows = new Map(list.assets.map((r) => [r.id, r]));
  return entries.flatMap((e) => {
    const row = rows.get(e.id);
    return row && rowSha(row) !== e.rowSha ? [`${e.id}: row changed since the last convert (run convert)`] : [];
  });
}

function checkFile(entry: ModelEntry, modelsDir: string): string[] {
  if (!OUTPUT_NAME.test(entry.file)) return [`${entry.id}: file name "${entry.file}" is not <id>.<sha8>.glb`];
  const path = insideDir(modelsDir, entry.file);
  if (!existsSync(path)) return [`${entry.id}: file ${entry.file} is missing`];
  const bytes = readFileSync(path);
  const problems: string[] = [];
  if (sha256(bytes).slice(0, 8) !== entry.file.split('.')[1]) problems.push(`${entry.id}: content hash does not match the name ${entry.file}`);
  if (bytes.length !== entry.bytes) problems.push(`${entry.id}: file is ${bytes.length} bytes, the index says ${entry.bytes}`);
  return problems;
}

function checkBudgets(entry: ModelEntry, limits: CheckLimits): string[] {
  const budget = CLASS_BUDGETS[entry.class as ClassName];
  if (!budget) return [`${entry.id}: unknown class "${entry.class}"`];
  const problems: string[] = [];
  if (entry.tris > budget.trisMax) problems.push(`${entry.id}: ${entry.tris} tris is over the ${entry.class} ceiling ${budget.trisMax}`);
  if (entry.bytes > budget.bytesMax) problems.push(`${entry.id}: ${entry.bytes} bytes is over the ${entry.class} ceiling ${budget.bytesMax}`);
  const outside = entry.luma < limits.lumaMin || entry.luma > limits.lumaMax;
  if (outside && entry.lumaException === null) {
    problems.push(`${entry.id}: luma ${entry.luma} is outside ${limits.lumaMin} to ${limits.lumaMax} (add a lumaException to the row)`);
  }
  problems.push(...checkLumaException(entry));
  return problems;
}

/** A luma exception must be earned: the gain really sits at its cap. */
function checkLumaException(entry: ModelEntry): string[] {
  if (entry.lumaException === null || entry.luma >= TEXTURE_LUMA_MIN || entry.gain >= TEXTURE_GAIN_MAX - 0.01) return [];
  return [`${entry.id}: lumaException on a texture that is dark at gain ${entry.gain}, below the ${TEXTURE_GAIN_MAX} cap (the brightening did not converge)`];
}

function checkOrphans(entries: readonly ModelEntry[], modelsDir: string): string[] {
  const referenced = new Set(entries.map((e) => e.file));
  if (!existsSync(modelsDir)) return [];
  return readdirSync(modelsDir)
    .filter((name) => OUTPUT_NAME.test(name) && !referenced.has(name))
    .map((name) => `${name}: orphan file, no index entry references it`);
}

function checkTotals(entries: readonly ModelEntry[], limits: CheckLimits): string[] {
  const total = entries.reduce((sum, e) => sum + e.bytes, 0);
  const problems: string[] = [];
  if (total > limits.totalBytesMax) problems.push(`total: ${total} bytes is over the ${limits.totalBytesMax} budget`);
  if (entries.length > 0 && total / entries.length > limits.meanBytesMax) {
    problems.push(`total: mean ${Math.round(total / entries.length)} bytes is over the ${limits.meanBytesMax} budget`);
  }
  return problems;
}

/** Validate the committed outputs against the list and the budgets; needs no raw files. One string per problem. */
export function checkOutputs(input: CheckInput): string[] {
  const limits = { ...DEFAULT_LIMITS, ...input.limits };
  const entries = input.index.models;
  const missing = existsSync(input.modelsDir) ? [] : [`models directory ${input.modelsDir} does not exist`];
  return [
    ...missing,
    ...checkSets(input.list, entries),
    ...checkStale(input.list, entries),
    ...entries.flatMap((e) => [...checkFile(e, input.modelsDir), ...checkBudgets(e, limits)]),
    ...checkOrphans(entries, input.modelsDir),
    ...checkTotals(entries, limits),
  ];
}
