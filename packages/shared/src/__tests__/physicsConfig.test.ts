import { describe, expect, it } from 'vitest';
import {
  CLASS_MATERIAL,
  GROUND_GROUPS,
  GROUP_GROUND,
  GROUP_PROP,
  PIT_GROUPS,
  REST_GROUPS,
  RIM_GROUPS,
  WALL_GROUPS,
  WALL_HALF_THICKNESS,
  WALL_MARGIN,
  groundHalfExtent,
  groupsInteract,
  interactionGroups,
} from '../physicsConfig.js';

describe('collision groups', () => {
  it('packs membership into the high half and the filter into the low half', () => {
    expect(interactionGroups(GROUP_PROP, GROUP_GROUND | GROUP_PROP)).toBe(0x00020003);
    expect(REST_GROUPS).toBe(0x00020003);
    expect(PIT_GROUPS).toBe(0x00020006);
  });

  it('lets a resting prop meet ground and props, and a pit prop meet the rim and props', () => {
    expect(groupsInteract(REST_GROUPS, GROUND_GROUPS)).toBe(true);
    expect(groupsInteract(PIT_GROUPS, GROUND_GROUPS)).toBe(false);
    expect(groupsInteract(PIT_GROUPS, RIM_GROUPS)).toBe(true);
    expect(groupsInteract(REST_GROUPS, RIM_GROUPS)).toBe(false);
    expect(groupsInteract(REST_GROUPS, PIT_GROUPS)).toBe(true);
  });

  it('stops props with the walls in both phases', () => {
    expect(groupsInteract(REST_GROUPS, WALL_GROUPS)).toBe(true);
    expect(groupsInteract(PIT_GROUPS, WALL_GROUPS)).toBe(true);
  });
});

describe('CLASS_MATERIAL', () => {
  it('has a heavy, low-bounce material for every size class', () => {
    for (const cls of ['small', 'medium', 'large', 'huge', 'tower'] as const) {
      expect(CLASS_MATERIAL[cls].density).toBeGreaterThanOrEqual(1);
      expect(CLASS_MATERIAL[cls].restitution).toBeLessThanOrEqual(0.1);
    }
  });

  it('makes a tower at least as heavy as a huge prop', () => {
    expect(CLASS_MATERIAL.tower.density).toBeGreaterThanOrEqual(CLASS_MATERIAL.huge.density);
  });
});

describe('groundHalfExtent', () => {
  it('pads the walls out by 4 for the old and the city bounds', () => {
    expect(groundHalfExtent({ halfW: 36, halfH: 36 })).toBe(41.5);
    expect(groundHalfExtent({ halfW: 59, halfH: 59 })).toBe(64.5);
  });

  it('follows the larger half extent', () => {
    expect(groundHalfExtent({ halfW: 59, halfH: 20 })).toBe(64.5);
    expect(groundHalfExtent({ halfW: 20, halfH: 59 })).toBe(64.5);
  });

  it('always reaches past the outer face of the walls', () => {
    const bounds = { halfW: 59, halfH: 30 };
    expect(groundHalfExtent(bounds)).toBeGreaterThan(59 + WALL_MARGIN + 2 * WALL_HALF_THICKNESS);
  });
});
