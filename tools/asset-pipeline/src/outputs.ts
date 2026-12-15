import { createHash } from 'node:crypto';
import { readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import type { AssetRow } from './assetList.js';
import { insideDir } from './paths.js';

export interface ModelEntry {
  id: string;
  archetype: string;
  alsoFor: string[];
  class: string;
  file: string;
  bytes: number;
  tris: number;
  verts: number;
  tex: number;
  bbox: [number, number, number];
  reach: number;
  yaw: number;
  fit: string;
  anchor: string;
  doubleSided: boolean;
  simplifyError: number;
  luma: number;
  gain: number;
  color: string;
  lumaException: string | null;
  srcSha: string;
  rowSha: string;
  pipeline: number;
}

export interface ModelIndex {
  version: 1;
  models: ModelEntry[];
}

export function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** `<id>.<first 8 hex of the sha256 of the bytes>.glb` */
export function contentName(id: string, bytes: Uint8Array): string {
  return `${id}.${sha256(bytes).slice(0, 8)}.glb`;
}

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (typeof value !== 'object' || value === null) return value;
  const entries = Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1));
  return Object.fromEntries(entries.map(([k, v]) => [k, canonical(v)]));
}

/** sha256 of the row's JSON with keys sorted, so key order in assets.json never matters. */
export function rowSha(row: AssetRow): string {
  return sha256(Buffer.from(JSON.stringify(canonical(row))));
}

const round = (v: number, places: number): number => Number(v.toFixed(places));

function tidy(entry: ModelEntry): ModelEntry {
  return {
    ...entry,
    bbox: entry.bbox.map((v) => round(v, 4)) as [number, number, number],
    reach: round(entry.reach, 4),
    simplifyError: round(entry.simplifyError, 4),
    luma: round(entry.luma, 3),
    gain: round(entry.gain, 3),
  };
}

export async function readIndex(file: string): Promise<ModelIndex> {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as ModelIndex;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return { version: 1, models: [] };
    throw err;
  }
}

/** Two-space JSON with a trailing newline and rounded numbers, so an unchanged run rewrites identical bytes. */
export async function writeIndex(file: string, models: readonly ModelEntry[]): Promise<void> {
  const index: ModelIndex = { version: 1, models: models.map(tidy) };
  await writeFile(file, `${JSON.stringify(index, null, 2)}\n`);
}

/** The only names the pipeline ever deletes. */
export const OUTPUT_NAME = /^[a-z0-9-]+\.[0-9a-f]{8}\.glb$/;

/**
 * Delete stale outputs: direct children of the models directory named like pipeline
 * outputs that no index entry references. Never recurses, never touches other names.
 * Files of `protectedIds` (rows that are in the list but have no index entry) are never deleted:
 * deleting them would turn a missing index entry into lost data.
 */
export async function pruneOutputs(modelsDir: string, models: readonly ModelEntry[], protectedIds: ReadonlySet<string> = new Set()): Promise<string[]> {
  const keep = new Set(models.map((m) => m.file));
  const stale = (await readdir(modelsDir, { withFileTypes: true }))
    .filter((e) => e.isFile() && OUTPUT_NAME.test(e.name) && !keep.has(e.name) && !protectedIds.has(e.name.split('.')[0] ?? ''))
    .map((e) => e.name);
  await Promise.all(stale.map((name) => unlink(insideDir(modelsDir, name))));
  return stale;
}
