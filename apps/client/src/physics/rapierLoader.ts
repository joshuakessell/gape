// The only module that imports the physics engine as a value. The package inlines
// its ~4.3 MB WASM, so it must load through a dynamic import to stay out of the
// entry chunk. Every other physics file uses type-only imports.
import type RAPIER from '@dimforge/rapier3d-compat';

/** The engine namespace, as returned by the loader. */
export type Rapier = typeof RAPIER;

let cached: Promise<Rapier> | null = null;

/** Load and initialise the engine once; a failed load is forgotten so the next call retries. */
export function loadRapier(): Promise<Rapier> {
  cached ??= import('@dimforge/rapier3d-compat')
    .then(async (mod) => {
      await mod.default.init();
      return mod.default;
    })
    .catch((e: unknown) => {
      cached = null;
      throw e;
    });
  return cached;
}
