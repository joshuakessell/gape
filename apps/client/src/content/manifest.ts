import type { ContentManifest } from '@gape/shared';

// Phase 1 fixed map: 260 props worth 1050 points, placed once with no respawns,
// still primitive geometry. Footprints range from tiny (swallowable at once) to
// large (needs a few growths first). Real assets swap in later behind this shape.
export const MANIFEST: ContentManifest = {
  props: [
    { id: 'pebble', shape: 'box', class: 'small', footprintRadius: 0.35, height: 0.4, topple: false, points: 1, color: '#9aa0a6', spawnCount: 100, maxInstances: 100 },
    { id: 'cone', shape: 'cone', class: 'small', footprintRadius: 0.4, height: 1.0, topple: true, points: 2, color: '#f4a259', spawnCount: 60, maxInstances: 60 },
    { id: 'bin', shape: 'cylinder', class: 'medium', footprintRadius: 0.55, height: 1.1, topple: true, points: 4, color: '#4c6e5d', spawnCount: 40, maxInstances: 40 },
    { id: 'lamp', shape: 'cylinder', class: 'medium', footprintRadius: 0.25, height: 3.2, topple: true, points: 6, color: '#cdd3df', spawnCount: 30, maxInstances: 30 },
    { id: 'crate', shape: 'box', class: 'large', footprintRadius: 1.0, height: 1.8, topple: false, points: 12, color: '#b5651d', spawnCount: 20, maxInstances: 20 },
    { id: 'kiosk', shape: 'box', class: 'huge', footprintRadius: 1.8, height: 3.0, topple: false, points: 25, color: '#6d6875', spawnCount: 10, maxInstances: 10 },
  ],
};
