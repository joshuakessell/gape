import { readFile } from 'node:fs/promises';
import { CLASS_BUDGETS, CLASS_NAMES, type ClassName, TEX_SIZES, YAWS } from './budgets.js';

export interface AssetRow {
  id: string;
  src: string;
  archetype: string;
  class: ClassName;
  yaw: number;
  tris?: number;
  tex?: number;
  fit?: 'contain' | 'height';
  anchor?: 'bbox' | 'base';
  alsoFor?: string[];
  doubleSided?: boolean;
  lumaException?: string;
  saturation?: number;
}

export interface AssetList {
  version: 1;
  assets: AssetRow[];
}

/** Every problem found in the list, reported together. */
export class AssetListError extends Error {
  readonly problems: readonly string[];

  constructor(problems: readonly string[]) {
    super(`asset list is invalid:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    this.name = 'AssetListError';
    this.problems = problems;
  }
}

type Raw = Record<string, unknown>;
/** Returns a problem message ("<field>: ...") or nothing. */
type Check = (row: Raw) => string | undefined;

const ID_PATTERN = /^[a-z0-9-]+$/;

const isString = (v: unknown): v is string => typeof v === 'string';

function checkId(row: Raw): string | undefined {
  const ok = isString(row.id) && ID_PATTERN.test(row.id);
  return ok ? undefined : 'id: must match ^[a-z0-9-]+$';
}

function checkSrc(row: Raw): string | undefined {
  const src = row.src;
  const plain = isString(src) && src.endsWith('.glb') && !/[\\/]/.test(src) && !src.includes('..');
  return plain ? undefined : 'src: must be a plain .glb file name (no slash, backslash or "..")';
}

function checkArchetype(row: Raw): string | undefined {
  const ok = isString(row.archetype) && ID_PATTERN.test(row.archetype);
  return ok ? undefined : 'archetype: must be a non-empty id (^[a-z0-9-]+$)';
}

function checkClass(row: Raw): string | undefined {
  const ok = isString(row.class) && (CLASS_NAMES as string[]).includes(row.class);
  return ok ? undefined : `class: must be one of ${CLASS_NAMES.join(', ')}`;
}

function checkYaw(row: Raw): string | undefined {
  const ok = typeof row.yaw === 'number' && YAWS.includes(row.yaw);
  return ok ? undefined : `yaw: must be one of ${YAWS.join(', ')}`;
}

function checkTris(row: Raw): string | undefined {
  if (row.tris === undefined) return undefined;
  const ceiling = CLASS_BUDGETS[row.class as ClassName]?.trisMax;
  const ok = Number.isInteger(row.tris) && (row.tris as number) >= 1 && (ceiling === undefined || (row.tris as number) <= ceiling);
  return ok ? undefined : `tris: must be an integer from 1 to the class ceiling${ceiling === undefined ? '' : ` (${ceiling})`}`;
}

function checkTex(row: Raw): string | undefined {
  if (row.tex === undefined) return undefined;
  return TEX_SIZES.includes(row.tex as number) ? undefined : `tex: must be one of ${TEX_SIZES.join(', ')}`;
}

function oneOf(field: 'fit' | 'anchor', allowed: readonly string[]): Check {
  return (row) => {
    if (row[field] === undefined) return undefined;
    return allowed.includes(row[field] as string) ? undefined : `${field}: must be one of ${allowed.join(', ')}`;
  };
}

function checkAlsoFor(row: Raw): string | undefined {
  const list = row.alsoFor;
  if (list === undefined) return undefined;
  if (!Array.isArray(list)) return 'alsoFor: must be a list of archetype ids';
  if (!list.every((a) => isString(a) && ID_PATTERN.test(a))) return 'alsoFor: every entry must be an id (^[a-z0-9-]+$)';
  if (new Set(list).size !== list.length) return 'alsoFor: entries must be distinct';
  return list.includes(row.archetype) ? 'alsoFor: must not repeat the row\'s own archetype' : undefined;
}

function checkDoubleSided(row: Raw): string | undefined {
  const ok = row.doubleSided === undefined || typeof row.doubleSided === 'boolean';
  return ok ? undefined : 'doubleSided: must be true or false';
}

function checkLumaException(row: Raw): string | undefined {
  const reason = row.lumaException;
  const ok = reason === undefined || (isString(reason) && reason.trim() !== '');
  return ok ? undefined : 'lumaException: must be a non-empty reason string';
}

function checkSaturation(row: Raw): string | undefined {
  if (row.saturation === undefined) return undefined;
  const v = row.saturation;
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 2 ? undefined : 'saturation: must be a number from 0 (grey) to 2';
}

const KNOWN_KEYS: ReadonlySet<string> = new Set([
  'id', 'src', 'archetype', 'class', 'yaw', 'tris', 'tex', 'fit', 'anchor', 'alsoFor', 'doubleSided', 'lumaException', 'saturation',
]);

/** A misspelt option would be silently ignored while still changing the row hash, so name it. */
function checkKeys(row: Raw): string | undefined {
  const unknown = Object.keys(row).filter((key) => !KNOWN_KEYS.has(key));
  return unknown.length === 0 ? undefined : `unknown field${unknown.length > 1 ? 's' : ''} ${unknown.map((k) => `"${k}"`).join(', ')} (known: ${[...KNOWN_KEYS].join(', ')})`;
}

const CHECKS: readonly Check[] = [
  checkKeys,
  checkId,
  checkSrc,
  checkArchetype,
  checkClass,
  checkYaw,
  checkTris,
  checkTex,
  oneOf('fit', ['contain', 'height']),
  oneOf('anchor', ['bbox', 'base']),
  checkAlsoFor,
  checkDoubleSided,
  checkLumaException,
  checkSaturation,
];

function rowLabel(row: unknown, index: number): string {
  const id = (row as Raw | null)?.id;
  return isString(id) && id !== '' ? `row "${id}"` : `row #${index + 1}`;
}

function checkRow(row: unknown, index: number): string[] {
  const label = rowLabel(row, index);
  if (typeof row !== 'object' || row === null || Array.isArray(row)) return [`${label}: must be an object`];
  return CHECKS.map((check) => check(row as Raw))
    .filter((msg): msg is string => msg !== undefined)
    .map((msg) => `${label} ${msg}`);
}

function checkShape(raw: unknown): string[] {
  if (typeof raw !== 'object' || raw === null) return ['list: must be an object'];
  const list = raw as Raw;
  const problems: string[] = [];
  if (list.version !== 1) problems.push('list version: must be 1');
  if (!Array.isArray(list.assets)) problems.push('list assets: must be an array');
  return problems;
}

function checkDuplicates(assets: readonly unknown[]): string[] {
  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const row of assets) {
    const id = (row as Raw | null)?.id;
    if (isString(id)) (seen.has(id) ? dupes : seen).add(id);
  }
  return [...dupes].map((id) => `row "${id}" id: appears more than once`);
}

/** Validate the list shape and every row; throws one AssetListError naming each bad row and field. */
export function validateAssetList(raw: unknown): AssetList {
  const problems = checkShape(raw);
  const assets = (raw as Raw | null)?.assets;
  if (Array.isArray(assets)) problems.push(...assets.flatMap(checkRow), ...checkDuplicates(assets));
  if (problems.length > 0) throw new AssetListError(problems);
  return raw as AssetList;
}

export async function readAssetList(file: string): Promise<AssetList> {
  let raw: unknown;
  try {
    raw = JSON.parse(await readFile(file, 'utf8'));
  } catch (err) {
    throw new AssetListError([`${file}: ${(err as Error).message}`]);
  }
  return validateAssetList(raw);
}
