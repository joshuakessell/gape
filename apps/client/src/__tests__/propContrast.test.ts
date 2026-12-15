import { describe, expect, it } from 'vitest';
import type { PropDef, ZoneKind } from '@gape/shared';
import { PROP_RULES } from '../content/city';
import { MANIFEST } from '../content/manifest';
import { ZONE_COLORS, contrastRatio } from '../scene/palette';

// Props must not vanish into the ground they stand on (UI audit, Phase 3). Contrast is computed on the flat
// base colours, before lighting, so it is a floor check: it catches dark-on-dark and light-on-light, not shading.
//
// A prop passes when one of its body colours reaches 3:1 against at least one zone kind it is placed on, and
// against the road as well when it is placed on the road (the darkest ground, where dark props were lost).
// A tinted archetype (cars, buildings) must pass for every one of its tints. An untinted one passes through any
// of its colours, so a dark window band or a grey pole does not fail an archetype whose body reads well.
//
// Light props cannot reach 3:1 against both the dark road and the pale sidewalk, so a prop placed only on pale
// ground is made dark enough for it instead (lamps, crates, kiosks).

const MIN = 3;

/** Archetypes allowed to miss the rule, and why. The test fails if one starts passing, so this cannot go stale. */
const EXCEPTIONS: Record<string, string> = {
  building: 'lot is a mid-tone; a tint cannot reach 3:1 against it without turning black or white. Read by height, roof band and rim.',
  tower: 'same as building: a tinted block on the mid-tone lot, readable by its height and roof band',
};

function placedZones(defId: string): ZoneKind[] {
  return [...new Set(PROP_RULES.filter((r) => r.defId === defId).map((r) => r.zone))];
}

function bodyColours(def: PropDef): { colours: string[]; tinted: boolean } {
  if (def.tints) return { colours: def.tints, tinted: true };
  return { colours: [def.color, ...(def.parts ?? []).map((p) => p.color)], tinted: false };
}

function holds(colour: string, zones: ZoneKind[]): boolean {
  const reads = (z: ZoneKind): boolean => contrastRatio(colour, ZONE_COLORS[z]) >= MIN;
  return zones.some(reads) && (!zones.includes('road') || reads('road'));
}

function passes(def: PropDef): boolean {
  const zones = placedZones(def.id);
  const { colours, tinted } = bodyColours(def);
  return tinted ? colours.every((c) => holds(c, zones)) : colours.some((c) => holds(c, zones));
}

describe('prop colours against the ground they are placed on', () => {
  for (const def of MANIFEST.props.filter((d) => !(d.id in EXCEPTIONS))) {
    it(`${def.id} reads at ${MIN}:1 on its ground`, () => {
      expect(placedZones(def.id).length).toBeGreaterThan(0);
      expect(passes(def)).toBe(true);
    });
  }

  it('lists only exceptions that really fail, so a fixed archetype leaves the list', () => {
    for (const id of Object.keys(EXCEPTIONS)) expect(passes(MANIFEST.props.find((d) => d.id === id)!), id).toBe(false);
  });

  it('keeps every car tint and the bus body readable on the asphalt', () => {
    const road = ZONE_COLORS.road;
    for (const id of ['car', 'bus']) {
      const def = MANIFEST.props.find((d) => d.id === id)!;
      for (const c of def.tints ?? [def.color]) expect(contrastRatio(c, road), `${id} ${c}`).toBeGreaterThanOrEqual(MIN);
    }
  });
});
