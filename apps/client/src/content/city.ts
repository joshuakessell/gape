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
 * the zone kind, a slot pattern, a keep chance and a yaw mode; 03-05 and 03-06 add the other archetypes.
 */
export const PROP_RULES: readonly PropRule[] = [
  { defId: 'lamp', zone: 'sidewalk', pattern: { kind: 'line', offset: 0, spacing: 12 }, chance: 1, yaw: 'free' },
];

/** The generated city and its props; invalid params or rules throw when this module loads. */
export const CITY = generateCity(CITY_PARAMS, { manifest: MANIFEST, rules: PROP_RULES });
