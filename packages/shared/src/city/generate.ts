import { mulberry32 } from '../layout.js';
import { assignChunks, chunkGrid } from './chunks.js';
import { placeRules } from './place.js';
import type { CityContent, CityModel, CityParams } from './types.js';
import { assertCityParams, buildZones, halfExtent } from './zones.js';

/**
 * Build the city from the params, and place its props when content is given, all from one seeded
 * stream (zones first, then props, then chunk order). Throws when the params or the rules are invalid.
 */
export function generateCity(params: CityParams, content?: CityContent): CityModel {
  assertCityParams(params);
  const rng = mulberry32(params.seed);
  const { zones, uses } = buildZones(params, rng);
  const half = halfExtent(params);
  const placed = content ? placeRules(zones, content, rng) : [];
  const { props, chunks } = assignChunks(placed, chunkGrid(params), content?.manifest ?? { props: [] });
  return { params, bounds: { halfW: half, halfH: half }, zones, uses, props, chunks };
}
