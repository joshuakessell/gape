import { MODELS, type ModelEntry, modelById } from '../content/models';
import type { LoadedModel } from '../models/build';
import { loadOrder, nearestByModel, PLAYER_SPAWN } from '../models/order';
import { LOAD_CONCURRENCY, runQueue } from '../models/queue';
import { noteDecoded, noteFailed, noteLoading } from '../models/store';
import { SLOTS, slotModelIds } from '../models/slots';
import { ensurePhysics } from './physicsBoot';

type ModelLoader = (entry: ModelEntry) => Promise<LoadedModel>;

let started = false;

/** The only way to the glTF loader: one dynamic import, so its code stays out of the entry chunk. */
async function lazyLoad(entry: ModelEntry): Promise<LoadedModel> {
  const { loadModel } = await import('../models/loader');
  return loadModel(entry);
}

/** The slot models, nearest to the spawn first (small classes first on a tie). */
function orderedIds(): string[] {
  const wanted = new Set(slotModelIds());
  const known = MODELS.filter((m) => wanted.has(m.id));
  const unknown = [...wanted].filter((id) => !modelById(id));
  return [...loadOrder(known, nearestByModel(SLOTS, PLAYER_SPAWN)), ...unknown];
}

/** Fetch and decode one model; the render-loop pump (not this boot) uploads it and marks it ready. */
async function loadOne(id: string, load: ModelLoader): Promise<void> {
  noteLoading(id);
  const entry = modelById(id);
  if (!entry) throw new Error('not in the model index');
  noteDecoded(await load(entry));
}

function failed(id: string, error: unknown): void {
  console.warn(`[gape] model ${id} failed to load`, error);
  noteFailed(id);
}

/**
 * Ask for every slot model, once, in load order with at most 6 fetches at once and one retry. A model that
 * fails twice is marked failed and its props keep their primitive; the rest carry on.
 */
export function startModels(load: ModelLoader = lazyLoad): void {
  if (started) return;
  started = true;
  const options = { concurrency: LOAD_CONCURRENCY, retries: 1, onFailed: failed };
  void runQueue(orderedIds(), (id) => loadOne(id, load), options);
}

/** Idle-time boot: the physics engine first, then the models whether or not physics came up. */
export async function bootAssets(load: ModelLoader = lazyLoad): Promise<void> {
  await ensurePhysics();
  startModels(load);
}
