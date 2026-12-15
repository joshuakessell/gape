import type { ContentManifest } from '@gape/shared';

// Body colours picked per prop by its seeded variant. Instance colour multiplies the part colour, so the white
// body parts show the tint exactly and the grey roof band or dark cabin shows a darker shade of it.
const BUILDING_TINTS = ['#d98c5f', '#7fa7c9', '#c9b46a', '#9a8fb3'];
const CAR_TINTS = ['#d1495b', '#3d7dca', '#f2c14e', '#e8e8e8'];

// The city's seventeen archetypes across five size classes, all primitive geometry; the placement rules live in
// city.ts. Footprints range from tiny (swallowable at once) to towers (Abyss only). Real assets swap in later
// behind this shape.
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
    // Street furniture and litter. Hulls are the gating shape; parts are what you see and collide with.
    { id: 'can', shape: 'cylinder', class: 'small', footprintRadius: 0.15, height: 0.35, points: 1, color: '#c0392b' },
    { id: 'litter', shape: 'cylinder', class: 'small', footprintRadius: 0.45, height: 0.5, points: 1, color: '#2f3e46' },
    {
      id: 'hydrant', shape: 'cylinder', class: 'medium', footprintRadius: 0.3, height: 0.9, points: 4, color: '#d64545',
      parts: [
        { shape: 'cylinder', halfX: 0.22, height: 0.75, offset: { x: 0, y: -0.075, z: 0 }, color: '#d64545' },
        { shape: 'cylinder', halfX: 0.3, height: 0.15, offset: { x: 0, y: 0.375, z: 0 }, color: '#b23a3a' },
      ],
    },
    {
      id: 'bench', shape: 'box', class: 'medium', footprintRadius: 0.9, halfDepth: 0.35, height: 0.8, points: 5, color: '#8b5a2b',
      parts: [
        { shape: 'box', halfX: 0.8, halfZ: 0.3, height: 0.35, offset: { x: 0, y: -0.225, z: 0 }, color: '#5b4636' },
        { shape: 'box', halfX: 0.9, halfZ: 0.35, height: 0.1, offset: { x: 0, y: 0, z: 0 }, color: '#8b5a2b' },
        { shape: 'box', halfX: 0.9, halfZ: 0.06, height: 0.35, offset: { x: 0, y: 0.225, z: -0.29 }, color: '#8b5a2b' },
      ],
    },
    {
      id: 'sign', shape: 'cylinder', class: 'medium', footprintRadius: 0.3, height: 2.6, points: 5, color: '#9aa0a6',
      parts: [
        { shape: 'cylinder', halfX: 0.06, height: 2.0, offset: { x: 0, y: -0.3, z: 0 }, color: '#9aa0a6' },
        { shape: 'box', halfX: 0.28, halfZ: 0.04, height: 0.6, offset: { x: 0, y: 1.0, z: 0 }, color: '#2a6fdb' },
      ],
    },
    // A bus is a huge-class vehicle: Crater swallows it. The window band is visual only.
    {
      id: 'bus', shape: 'box', class: 'huge', footprintRadius: 2.4, halfDepth: 0.95, height: 2.2, points: 30, color: '#f2b134',
      parts: [
        { shape: 'box', halfX: 2.4, halfZ: 0.9, height: 2.2, offset: { x: 0, y: 0, z: 0 }, color: '#f2b134' },
        { shape: 'box', halfX: 2.3, halfZ: 0.95, height: 0.5, offset: { x: 0, y: 0.45, z: 0 }, color: '#2e3440', collider: false },
      ],
    },
    {
      id: 'bigtree', shape: 'cylinder', class: 'huge', footprintRadius: 2.4, height: 6, points: 28, color: '#2a6b34',
      parts: [
        { shape: 'cylinder', halfX: 0.4, height: 2.4, offset: { x: 0, y: -1.8, z: 0 }, color: '#6b4423' },
        { shape: 'cone', halfX: 2.4, height: 3.6, offset: { x: 0, y: 1.2, z: 0 }, color: '#2a6b34' },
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
