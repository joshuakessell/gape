import { mulberry32 } from '../layout.js';
import { placeRules } from './place.js';
import type { CityContent, CityModel, CityParams } from './types.js';
import { assertCityParams, buildZones, halfExtent } from './zones.js';

/**
 * Build the city from the params, and place its props when content is given, all from one seeded
 * stream (zones first, then props). Throws when the params or the rules are invalid.
 */
export function generateCity(params: CityParams, content?: CityContent): CityModel {
  assertCityParams(params);
  const rng = mulberry32(params.seed);
  const { zones, uses } = buildZones(params, rng);
  const half = halfExtent(params);
  const props = content ? placeRules(zones, content, rng) : [];
  return { params, bounds: { halfW: half, halfH: half }, zones, uses, props };
}
