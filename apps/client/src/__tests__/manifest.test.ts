import { hullEncloses } from '@gape/shared';
import { describe, expect, it } from 'vitest';
import { CITY } from '../content/city';
import { MANIFEST } from '../content/manifest';
import { VIEW_UNITS_SHORT_SIDE } from '../scene/cameraConfig';

describe('prop supply', () => {
  it('places at least one prop of every archetype', () => {
    for (const def of MANIFEST.props) expect(CITY.props.some((p) => p.defId === def.id), def.id).toBe(true);
  });

  it('gives every archetype a hull that encloses its parts', () => {
    for (const def of MANIFEST.props) expect(hullEncloses(def), def.id).toBe(true);
  });

  it('keeps every prop under half the start view, so tall buildings do not bury the hole and the HUD', () => {
    for (const def of MANIFEST.props) expect(def.height, def.id).toBeLessThanOrEqual(VIEW_UNITS_SHORT_SIDE / 2);
  });
});
