import type { BufferGeometry, Material } from 'three';
import { slotModelIds } from './slots';
import type { LoadedModel } from './build';

// The session-long record of every model: where it is in its load, the queue of decoded models waiting to be
// made ready, and the per-archetype geometry and material views the draw slots subscribe to. The store owns
// every loaded GPU resource for the whole session and never disposes any: rounds, swaps and Play Again reuse them.

export type ModelStatus = 'idle' | 'loading' | 'decoded' | 'ready' | 'failed';

/** What a slot draws for one (archetype, model): the fitted geometry and the model's shared material. */
export interface ReadyView {
  readonly geometry: BufferGeometry;
  readonly material: Material;
}

const status = new Map<string, ModelStatus>();
const queue: LoadedModel[] = [];
const views = new Map<string, ReadonlyMap<string, ReadyView>>();
const listeners = new Set<() => void>();

export function noteLoading(id: string): void {
  status.set(id, 'loading');
}

/** Queue a decoded model; it is not drawn until takeDecoded hands it to markReady. */
export function noteDecoded(model: LoadedModel): void {
  status.set(model.id, 'decoded');
  queue.push(model);
}

/** The oldest decoded model not yet made ready, or undefined. */
export function takeDecoded(): LoadedModel | undefined {
  return queue.shift();
}

function viewsOf(model: LoadedModel): ReadonlyMap<string, ReadyView> {
  const map = new Map<string, ReadyView>();
  for (const [defId, geometry] of model.geometries) map.set(defId, Object.freeze({ geometry, material: model.material }));
  return map;
}

/** Record a model as drawable and tell every subscriber once. */
export function markReady(model: LoadedModel): void {
  views.set(model.id, viewsOf(model));
  status.set(model.id, 'ready');
  for (const listener of [...listeners]) listener();
}

/** A failed model stays failed for the session; its props keep drawing as the primitive. */
export function noteFailed(id: string): void {
  status.set(id, 'failed');
}

export function statusOf(id: string): ModelStatus {
  return status.get(id) ?? 'idle';
}

/** The same frozen view on every call for a ready (archetype, model), else null: a stable snapshot. */
export function readyModel(defId: string, modelId: string | null): ReadyView | null {
  if (modelId === null) return null;
  return views.get(modelId)?.get(defId) ?? null;
}

export function subscribeModels(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Ready and failed counts over the models the city draws, with their total. */
export function modelCounts(): { ready: number; failed: number; total: number } {
  const ids = slotModelIds();
  const count = (s: ModelStatus): number => ids.filter((id) => statusOf(id) === s).length;
  return { ready: count('ready'), failed: count('failed'), total: ids.length };
}
