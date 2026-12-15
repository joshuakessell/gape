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
    for (const cls of ['small', 'medium', 'large', 'huge'] as const) {
      expect(CLASS_MATERIAL[cls].density).toBeGreaterThanOrEqual(1);
      expect(CLASS_MATERIAL[cls].restitution).toBeLessThanOrEqual(0.1);
    }
  });
});
