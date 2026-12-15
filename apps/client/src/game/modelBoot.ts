import { type ModelEntry, modelById } from '../content/models';
import type { LoadedModel } from '../models/build';
import { markReady, noteDecoded, noteFailed, noteLoading, takeDecoded } from '../models/store';
import { slotModelIds } from '../models/slots';
import { ensurePhysics } from './physicsBoot';

type ModelLoader = (entry: ModelEntry) => Promise<LoadedModel>;

let started = false;

/** The only way to the glTF loader: one dynamic import, so its code stays out of the entry chunk. */
async function lazyLoad(entry: ModelEntry): Promise<LoadedModel> {
  const { loadModel } = await import('../models/loader');
  return loadModel(entry);
}

async function loadOne(id: string, load: ModelLoader): Promise<void> {
  noteLoading(id);
  try {
    const entry = modelById(id);
    if (!entry) throw new Error('not in the model index');
    noteDecoded(await load(entry));
    const model = takeDecoded();
    if (model) markReady(model);
  } catch (e) {
    console.warn(`[gape] model ${id} failed to load`, e);
    noteFailed(id);
  }
}

/** Ask for every slot model, once. A model that fails is marked failed and its props keep their primitive. */
export function startModels(load: ModelLoader = lazyLoad): void {
  if (started) return;
  started = true;
  for (const id of slotModelIds()) void loadOne(id, load);
}

/** Idle-time boot: the physics engine first, then the models whether or not physics came up. */
export async function bootAssets(load: ModelLoader = lazyLoad): Promise<void> {
  await ensurePhysics();
  startModels(load);
}
