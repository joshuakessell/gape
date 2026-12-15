import { mulberry32 } from '../layout.js';
import type { CityModel, CityParams } from './types.js';
import { assertCityParams, buildZones, halfExtent } from './zones.js';

/** Build the city's zones from the params; throws when the params are invalid. */
export function generateCity(params: CityParams): CityModel {
  assertCityParams(params);
  const { zones, uses } = buildZones(params, mulberry32(params.seed));
  const half = halfExtent(params);
  return { params, bounds: { halfW: half, halfH: half }, zones, uses };
}
