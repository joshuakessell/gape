import type { ContentManifest } from '@gape/shared';

// Body colours picked per prop by its seeded variant. Instance colour multiplies the part colour, so the white
// body parts show the tint exactly and the grey roof band or dark cabin shows a darker shade of it.
const BUILDING_TINTS = ['#d98c5f', '#7fa7c9', '#c9b46a', '#9a8fb3'];
const CAR_TINTS = ['#d1495b', '#3d7dca', '#f2c14e', '#e8e8e8'];

// Interim scatter (placement moves onto the city zones in 03-04): the 260 Phase 1 props plus cars and trees,
// placed once with no respawns, still primitive geometry. Footprints range from tiny (swallowable at once) to
// large (needs a few growths first). Real assets swap in later behind this shape.
export const MANIFEST: ContentManifest = {
  props: [
    { id: 'pebble', shape: 'box', class: 'small', footprintRadius: 0.35, height: 0.4, points: 1, color: '#9aa0a6', spawnCount: 100, maxInstances: 100 },
    { id: 'cone', shape: 'cone', class: 'small', footprintRadius: 0.4, height: 1.0, points: 2, color: '#f4a259', spawnCount: 60, maxInstances: 60 },
    { id: 'bin', shape: 'cylinder', class: 'medium', footprintRadius: 0.55, height: 1.1, points: 4, color: '#4c6e5d', spawnCount: 40, maxInstances: 40 },
    { id: 'lamp', shape: 'cylinder', class: 'medium', footprintRadius: 0.25, height: 3.2, points: 6, color: '#cdd3df', spawnCount: 30, maxInstances: 30 },
    { id: 'crate', shape: 'box', class: 'large', footprintRadius: 1.0, height: 1.8, points: 12, color: '#b5651d', spawnCount: 20, maxInstances: 20 },
    { id: 'kiosk', shape: 'box', class: 'huge', footprintRadius: 1.8, height: 3.0, points: 25, color: '#6d6875', spawnCount: 10, maxInstances: 10 },
    // Multi-part archetypes: the hull (shape, footprint, height) gates and scores, the parts are what you see and collide with.
    {
      id: 'car', shape: 'box', class: 'large', footprintRadius: 1.5, halfDepth: 0.75, height: 1.4, points: 14, color: '#d1495b', spawnCount: 10, maxInstances: 10,
      tints: CAR_TINTS,
      parts: [
        { shape: 'box', halfX: 1.5, halfZ: 0.75, height: 0.8, offset: { x: 0, y: -0.3, z: 0 }, color: '#ffffff' },
        { shape: 'box', halfX: 0.8, halfZ: 0.65, height: 0.6, offset: { x: -0.2, y: 0.4, z: 0 }, color: '#2e3440' },
      ],
    },
    {
      id: 'tree', shape: 'cylinder', class: 'large', footprintRadius: 1.4, height: 4.0, points: 12, color: '#2f7d3b', spawnCount: 10, maxInstances: 10,
      parts: [
        { shape: 'cylinder', halfX: 0.25, height: 1.6, offset: { x: 0, y: -1.2, z: 0 }, color: '#7a5230' },
        { shape: 'cone', halfX: 1.4, height: 2.4, offset: { x: 0, y: 0.8, z: 0 }, color: '#2f7d3b' },
      ],
    },
    // Buildings fill the city's lots: a small one (huge class, so Crater swallows it) and a tower (its own class, Abyss only).
    // Toy scale: the tower's circumscribed radius 3.54 stays under the Abyss opening cap of 3.71. The roof band is visual only.
    {
      id: 'building', shape: 'box', class: 'huge', footprintRadius: 1.8, height: 5, points: 28, color: '#ffffff',
      tints: BUILDING_TINTS,
      parts: [
        { shape: 'box', halfX: 1.8, height: 4.6, offset: { x: 0, y: -0.2, z: 0 }, color: '#ffffff' },
        { shape: 'box', halfX: 1.8, height: 0.4, offset: { x: 0, y: 2.3, z: 0 }, color: '#6b6b6b', collider: false },
      ],
    },
    {
      id: 'tower', shape: 'box', class: 'tower', footprintRadius: 2.5, height: 11, points: 60, color: '#ffffff',
      tints: BUILDING_TINTS,
      parts: [
        { shape: 'box', halfX: 2.5, height: 10.4, offset: { x: 0, y: -0.3, z: 0 }, color: '#ffffff' },
        { shape: 'box', halfX: 2.5, height: 0.6, offset: { x: 0, y: 5.2, z: 0 }, color: '#6b6b6b', collider: false },
      ],
    },
  ],
};
