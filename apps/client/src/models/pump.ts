import type { LoadedModel } from './build';
import { markReady, takeDecoded } from './store';

/** Upload the oldest decoded model, then mark it ready. At most one per call, so arrivals never stack into one frame. */
export function pumpOnce(upload: (model: LoadedModel) => void): boolean {
  const model = takeDecoded();
  if (!model) return false;
  upload(model);
  markReady(model);
  return true;
}
