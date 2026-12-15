// The only module that imports the physics engine as a value. The package inlines
// its ~4.3 MB WASM, so it must load through a dynamic import to stay out of the
// entry chunk. Every other physics file uses type-only imports.
import type RAPIER from '@dimforge/rapier3d-compat';

/** The engine namespace, as returned by the loader. */
export type Rapier = typeof RAPIER;

/**
 * Build a loader that imports and initialises the engine once and caches the
 * result. A failed load is forgotten, so the next call retries.
 */
export function createRapierLoader<T extends { init(): Promise<void> }>(
  importer: () => Promise<{ default: T }>,
): () => Promise<T> {
  let cached: Promise<T> | null = null;
  return () => {
    cached ??= importer()
      .then(async (mod) => {
        await mod.default.init();
        return mod.default;
      })
      .catch((e: unknown) => {
        cached = null;
        throw e;
      });
    return cached;
  };
}

const load = createRapierLoader<Rapier>(() => import('@dimforge/rapier3d-compat'));

/** Load and initialise the engine once; a failed load is forgotten so the next call retries. */
export function loadRapier(): Promise<Rapier> {
  return load();
}
