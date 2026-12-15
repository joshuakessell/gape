import { expect, it } from 'vitest';
import { lipDepthTest } from '../scene/Hole';

it('keeps the player lip always visible and lets buildings hide a rival lip', () => {
  expect(lipDepthTest(0)).toBe(false);
  for (let slot = 1; slot < 8; slot++) expect(lipDepthTest(slot)).toBe(true);
});
