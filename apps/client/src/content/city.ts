import { type CityParams, type PropRule, generateCity } from '@gape/shared';
import { MANIFEST } from './manifest';

// The game's city: a 4 x 4 block layout, 118 x 118 units, centred on the origin.
// Authored data kept in one place so the layout can be retuned without touching the generator.
// holeState reads the bounds from here, so this module must not import anything that imports holeState.

/** Block and road sizes, the quadrant mix and the seed that shuffles it. */
export const CITY_PARAMS: CityParams = {
  blocks: 4,
  block: 22,
  sidewalk: 3,
  road: 6,
  lotsPerSide: 2,
  quadrantUses: ['lots', 'lots', 'park', 'plaza'],
  seed: 1337,
};

/**
 * Where each archetype goes, in placement order (the order is part of the seeded result). Each rule names
 * the zone kind, a slot pattern, a keep chance and a yaw mode (unlisted: chance 1, free yaw). Densities and
 * chances were tuned against stageTuning.test.ts, which checks the supply per class, quadrant and stage.
 */
export const PROP_RULES: readonly PropRule[] = [
  // Buildings claim the lots before anything else: a tower on about a third, a small building on the rest.
  // A lot that got a tower rejects the building (same-zone overlap), so every lot holds exactly one.
  { defId: 'tower', zone: 'lot', pattern: { kind: 'fill' }, chance: 0.35, yaw: 'axis' },
  { defId: 'building', zone: 'lot', pattern: { kind: 'fill' }, chance: 1, yaw: 'axis' },
  // Vehicles park along the road edges, lined up with the road; most slots stay empty so lanes read as streets.
  { defId: 'bus', zone: 'road', pattern: { kind: 'line', offset: 1.75, spacing: 9 }, chance: 0.06, yaw: 'axis' },
  { defId: 'car', zone: 'road', pattern: { kind: 'line', offset: 2.0, spacing: 3.8 }, chance: 0.14, yaw: 'axis' },
  // Sidewalk furniture runs on the centreline, each kind on its own stagger so they do not collide.
  { defId: 'lamp', zone: 'sidewalk', pattern: { kind: 'line', offset: 0, spacing: 12 }, chance: 1 },
  { defId: 'bench', zone: 'sidewalk', pattern: { kind: 'line', offset: 0, spacing: 12, start: 3 }, chance: 0.35, yaw: 'axis' },
  { defId: 'bin', zone: 'sidewalk', pattern: { kind: 'line', offset: 0, spacing: 12, start: 9 }, chance: 0.5 },
  { defId: 'hydrant', zone: 'sidewalk', pattern: { kind: 'line', offset: 0, spacing: 16, start: 1.5 }, chance: 0.5 },
  { defId: 'sign', zone: 'sidewalk', pattern: { kind: 'line', offset: 0, spacing: 16, start: 7.5 }, chance: 0.4 },
  { defId: 'can', zone: 'sidewalk', pattern: { kind: 'scatter', perArea: 0.05 } },
  { defId: 'litter', zone: 'sidewalk', pattern: { kind: 'scatter', perArea: 0.02 } },
  // Parks: big trees and trees on lattices, benches and litter scattered between.
  { defId: 'bigtree', zone: 'park', pattern: { kind: 'grid', spacing: 8 }, chance: 0.5 },
  { defId: 'tree', zone: 'park', pattern: { kind: 'grid', spacing: 4 }, chance: 0.5 },
  { defId: 'bench', zone: 'park', pattern: { kind: 'scatter', perArea: 0.01 }, yaw: 'axis' },
  { defId: 'bin', zone: 'park', pattern: { kind: 'scatter', perArea: 0.006 } },
  { defId: 'litter', zone: 'park', pattern: { kind: 'scatter', perArea: 0.03 } },
  { defId: 'can', zone: 'park', pattern: { kind: 'scatter', perArea: 0.03 } },
  { defId: 'pebble', zone: 'park', pattern: { kind: 'scatter', perArea: 0.05 } },
  // Plazas hold kiosks and crates, with cones, litter and pebbles between them.
  { defId: 'kiosk', zone: 'plaza', pattern: { kind: 'scatter', perArea: 0.01 }, yaw: 'axis' },
  { defId: 'crate', zone: 'plaza', pattern: { kind: 'scatter', perArea: 0.02 }, yaw: 'axis' },
  { defId: 'cone', zone: 'plaza', pattern: { kind: 'scatter', perArea: 0.03 } },
  { defId: 'litter', zone: 'plaza', pattern: { kind: 'scatter', perArea: 0.03 } },
  { defId: 'pebble', zone: 'plaza', pattern: { kind: 'scatter', perArea: 0.06 } },
  // Loose small things on the roads, intersections included.
  { defId: 'cone', zone: 'road', pattern: { kind: 'scatter', perArea: 0.015 }, intersections: true },
  { defId: 'litter', zone: 'road', pattern: { kind: 'scatter', perArea: 0.02 }, intersections: true },
  { defId: 'pebble', zone: 'road', pattern: { kind: 'scatter', perArea: 0.04 }, intersections: true },
  // Optional archetypes added in Phase 5 plan 08, appended so every earlier rule's placements stay as they were.
  { defId: 'mailbox', zone: 'sidewalk', pattern: { kind: 'line', offset: 0, spacing: 20, start: 12 }, chance: 0.35 },
  { defId: 'bicycle', zone: 'sidewalk', pattern: { kind: 'line', offset: 0, spacing: 14, start: 11 }, chance: 0.3, yaw: 'axis' },
  { defId: 'planter', zone: 'plaza', pattern: { kind: 'scatter', perArea: 0.02 } },
  { defId: 'shrub', zone: 'park', pattern: { kind: 'scatter', perArea: 0.02 } },
  { defId: 'picnic', zone: 'park', pattern: { kind: 'scatter', perArea: 0.005 }, yaw: 'axis' },
  // The plazas are full by now, so a fill at the centre never fits; a dense scatter finds the one free spot.
  { defId: 'fountain', zone: 'plaza', pattern: { kind: 'scatter', perArea: 0.06 } },
];

/** The generated city and its props; invalid params or rules throw when this module loads. */
export const CITY = generateCity(CITY_PARAMS, { manifest: MANIFEST, rules: PROP_RULES });
