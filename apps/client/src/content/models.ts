import { type FitMode, type PropDef, isFitMode } from '@gape/shared';
import modelIndex from './modelIndex.json';

// The client's view of the generated model index (tools/asset-pipeline writes it, never edited by hand).
// Everything is validated once at module load: a bad index is a startup invariant, like CITY, so a broken
// file name or size can never reach a URL or a scale. Lookups use Maps, never plain-object keys.
// Archetype ids are only checked for shape here: the manifest imports this module, so it cannot be imported back.
// That every archetype and alsoFor id is a manifest archetype is asserted in modelAssets.test.ts (and fails the
// model at load time through build.ts), not at module load.

export type ModelClass = 'small' | 'medium' | 'large' | 'huge' | 'tower';

export interface ModelEntry {
  id: string;
  /** The archetype this model is chosen for; `alsoFor` lists extra archetypes that reuse the file. */
  archetype: string;
  alsoFor: readonly string[];
  class: ModelClass;
  yaw: number;
  fit: FitMode;
  anchor: 'bbox' | 'base';
  doubleSided: boolean;
  lumaException: string | null;
  /** Content-hashed file name under models/, `<id>.<sha8>.glb`. */
  file: string;
  bytes: number;
  tris: number;
  /** Width, height and depth of the unit-footprint model (x/z anchor at the origin, base at y 0). */
  bbox: readonly [number, number, number];
  /** Largest horizontal distance from the origin, unit-footprint units. */
  reach: number;
  luma: number;
  gain: number;
  simplifyError: number;
  /** Mean texture colour, #rrggbb. */
  color: string;
}

type Raw = Record<string, unknown>;

const ID = /^[a-z0-9-]+$/;
const FILE = /^([a-z0-9-]+)\.[0-9a-f]{8}\.glb$/;
const COLOR = /^#[0-9a-f]{6}$/;
const CLASSES: readonly string[] = ['small', 'medium', 'large', 'huge', 'tower'];
const YAWS: readonly number[] = [0, 90, 180, 270];

function bad(label: string, field: string): never {
  throw new Error(`model index: ${label}: bad ${field}`);
}

const isId = (v: unknown): v is string => typeof v === 'string' && ID.test(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function idField(raw: Raw, field: string, label: string): string {
  const v = raw[field];
  return isId(v) ? v : bad(label, field);
}

function numField(raw: Raw, field: string, label: string): number {
  const v = raw[field];
  return isNum(v) && v >= 0 ? v : bad(label, field);
}

function bboxField(raw: Raw, label: string): [number, number, number] {
  const v = raw.bbox;
  const ok = Array.isArray(v) && v.length === 3 && v.every((n) => isNum(n) && n > 0);
  return ok ? [v[0] as number, v[1] as number, v[2] as number] : bad(label, 'bbox');
}

function fileField(raw: Raw, id: string, label: string): string {
  const match = typeof raw.file === 'string' ? FILE.exec(raw.file) : null;
  return match && match[1] === id ? match[0] : bad(label, 'file');
}

function alsoForField(raw: Raw, label: string): string[] {
  const v = raw.alsoFor;
  return Array.isArray(v) && v.every(isId) ? [...v] : bad(label, 'alsoFor');
}

function identity(raw: Raw, label: string): Pick<ModelEntry, 'id' | 'archetype' | 'alsoFor' | 'class' | 'file'> {
  const id = idField(raw, 'id', label);
  const cls = raw.class;
  if (typeof cls !== 'string' || !CLASSES.includes(cls)) bad(label, 'class');
  return {
    id,
    archetype: idField(raw, 'archetype', label),
    alsoFor: alsoForField(raw, label),
    class: cls as ModelClass,
    file: fileField(raw, id, label),
  };
}

function look(raw: Raw, label: string): Pick<ModelEntry, 'yaw' | 'fit' | 'anchor' | 'doubleSided' | 'lumaException'> {
  const { yaw, fit, anchor, doubleSided, lumaException } = raw;
  if (typeof yaw !== 'number' || !YAWS.includes(yaw)) bad(label, 'yaw');
  if (!isFitMode(fit)) bad(label, 'fit');
  if (anchor !== 'bbox' && anchor !== 'base') bad(label, 'anchor');
  if (typeof doubleSided !== 'boolean') bad(label, 'doubleSided');
  if (lumaException !== null && typeof lumaException !== 'string') bad(label, 'lumaException');
  return { yaw, fit, anchor, doubleSided, lumaException };
}

function measures(raw: Raw, label: string): Pick<ModelEntry, 'bytes' | 'tris' | 'bbox' | 'reach' | 'luma' | 'gain' | 'simplifyError' | 'color'> {
  const color = raw.color;
  if (typeof color !== 'string' || !COLOR.test(color)) bad(label, 'color');
  return {
    bytes: numField(raw, 'bytes', label),
    tris: numField(raw, 'tris', label),
    bbox: bboxField(raw, label),
    reach: numField(raw, 'reach', label),
    luma: numField(raw, 'luma', label),
    gain: numField(raw, 'gain', label),
    simplifyError: numField(raw, 'simplifyError', label),
    color,
  };
}

function parseEntry(raw: unknown, index: number): ModelEntry {
  const label = `entry #${index + 1}`;
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return bad(label, 'entry');
  return Object.freeze({ ...identity(raw as Raw, label), ...look(raw as Raw, label), ...measures(raw as Raw, label) });
}

/** Validate a raw index; throws on the first bad field or a repeated id, so a broken index never loads. */
export function parseModelIndex(raw: unknown): readonly ModelEntry[] {
  const models = (raw as { models?: unknown } | null)?.models;
  if ((raw as { version?: unknown } | null)?.version !== 1 || !Array.isArray(models)) bad('index', 'shape');
  const entries = (models as unknown[]).map(parseEntry);
  if (new Set(entries.map((e) => e.id)).size !== entries.length) bad('index', 'ids (repeated)');
  return Object.freeze(entries);
}

export const MODELS: readonly ModelEntry[] = parseModelIndex(modelIndex);

const BY_ID: ReadonlyMap<string, ModelEntry> = new Map(MODELS.map((m) => [m.id, m]));

function byArchetype(entries: readonly ModelEntry[]): ReadonlyMap<string, readonly ModelEntry[]> {
  const map = new Map<string, ModelEntry[]>();
  for (const entry of entries) {
    for (const key of new Set([entry.archetype, ...entry.alsoFor])) map.set(key, [...(map.get(key) ?? []), entry]);
  }
  return map;
}

const BY_ARCHETYPE = byArchetype(MODELS);

export function modelById(id: string): ModelEntry | undefined {
  return BY_ID.get(id);
}

/** Every model that serves an archetype (primary or `alsoFor`), in index order. */
export function modelsFor(archetypeId: string): readonly ModelEntry[] {
  return BY_ARCHETYPE.get(archetypeId) ?? [];
}

/** The model's URL under the app base; the file name was validated at load, so nothing else is joined in. */
export function modelUrl(entry: ModelEntry): string {
  return `${import.meta.env.BASE_URL}models/${entry.file}`;
}

/** How many tints an archetype's variant cycles through (at least 1, so an untinted archetype has one). */
function tintSpan(def: PropDef): number {
  return Math.max(1, def.tints?.length ?? 0);
}

/**
 * How many seeded variants an archetype draws from: its tints times its models, so one draw picks both
 * (tint = variant mod tints, model = floor(variant / tints) mod models). An archetype with neither has 1.
 */
export function variantCount(def: PropDef): number {
  return tintSpan(def) * Math.max(1, modelsFor(def.id).length);
}

/** Which of an archetype's models (index into `modelsFor`) a prop with this variant shows; 0 when it has none. */
export function modelIndexFor(def: PropDef, variant: number): number {
  const models = modelsFor(def.id).length;
  return models === 0 ? 0 : Math.floor(variant / tintSpan(def)) % models;
}
