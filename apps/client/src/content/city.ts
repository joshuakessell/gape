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
 * the zone kind, a slot pattern, a keep chance and a yaw mode (unlisted: chance 1, free yaw). This is the
 * table so far; 03-06 adds the remaining archetypes.
 */
export const PROP_RULES: readonly PropRule[] = [
  // Buildings claim the lots before anything else: a tower on about a third, a small building on the rest.
  // A lot that got a tower rejects the building (same-zone overlap), so every lot holds exactly one.
  { defId: 'tower', zone: 'lot', pattern: { kind: 'fill' }, chance: 0.35, yaw: 'axis' },
  { defId: 'building', zone: 'lot', pattern: { kind: 'fill' }, chance: 1, yaw: 'axis' },
  // Cars park along the road edges, lined up with the road, and most slots stay empty so lanes read as streets.
  { defId: 'car', zone: 'road', pattern: { kind: 'line', offset: 2.0, spacing: 3.8 }, chance: 0.14, yaw: 'axis' },
  { defId: 'lamp', zone: 'sidewalk', pattern: { kind: 'line', offset: 0, spacing: 12 }, chance: 1 },
  { defId: 'bin', zone: 'sidewalk', pattern: { kind: 'line', offset: 0, spacing: 12, start: 9 }, chance: 0.5 },
  { defId: 'tree', zone: 'park', pattern: { kind: 'grid', spacing: 4 }, chance: 0.5 },
  { defId: 'bin', zone: 'park', pattern: { kind: 'scatter', perArea: 0.006 } },
  { defId: 'pebble', zone: 'park', pattern: { kind: 'scatter', perArea: 0.05 } },
  { defId: 'kiosk', zone: 'plaza', pattern: { kind: 'scatter', perArea: 0.01 }, yaw: 'axis' },
  { defId: 'crate', zone: 'plaza', pattern: { kind: 'scatter', perArea: 0.02 }, yaw: 'axis' },
  { defId: 'cone', zone: 'plaza', pattern: { kind: 'scatter', perArea: 0.03 } },
  { defId: 'pebble', zone: 'plaza', pattern: { kind: 'scatter', perArea: 0.06 } },
  { defId: 'cone', zone: 'road', pattern: { kind: 'scatter', perArea: 0.015 }, intersections: true },
  { defId: 'pebble', zone: 'road', pattern: { kind: 'scatter', perArea: 0.04 }, intersections: true },
];

/** The generated city and its props; invalid params or rules throw when this module loads. */
export const CITY = generateCity(CITY_PARAMS, { manifest: MANIFEST, rules: PROP_RULES });
