import type { LoadedModel } from './build';
import { markReady, noteFailed, takeDecoded } from './store';

/**
 * Upload the oldest decoded model, then mark it ready. At most one per call, so arrivals never stack into one frame.
 * An upload that throws (a lost context, a texture upload error) marks the model failed, so its props keep the
 * primitive and the ready + failed count can still reach the total, instead of the error escaping into the render loop.
 */
export function pumpOnce(upload: (model: LoadedModel) => void): boolean {
  const model = takeDecoded();
  if (!model) return false;
  try {
    upload(model);
  } catch (error) {
    console.warn(`[gape] model ${model.id} failed to upload`, error);
    noteFailed(model.id);
    return true;
  }
  markReady(model);
  return true;
}
