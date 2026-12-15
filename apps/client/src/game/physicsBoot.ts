import { createPhysics } from '../physics/world';
import { loadRapier } from '../physics/rapierLoader';

/** Load the engine and build the world. Resolves true when ready; on any failure it warns once and resolves false. */
export async function ensurePhysics(): Promise<boolean> {
  try {
    createPhysics(await loadRapier());
    return true;
  } catch (e) {
    console.warn('[gape] physics failed to load', e);
    return false;
  }
}
