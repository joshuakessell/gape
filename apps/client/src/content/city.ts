import { type CityParams, generateCity } from '@gape/shared';

// The game's city: a 4 x 4 block layout, 118 x 118 units, centred on the origin.
// Authored data kept in one place so the layout can be retuned without touching the generator.
// Imports only @gape/shared, so holeState can read the bounds from here without a cycle.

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

/** The generated city; invalid params throw when this module loads. */
export const CITY = generateCity(CITY_PARAMS);
