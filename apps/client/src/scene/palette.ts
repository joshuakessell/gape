import type { ZoneKind } from '@gape/shared';

// The city ground colours (UI-SPEC City palette), as sRGB hex. Kept free of three
// imports so node tests and the contrast check can load it.

/** Fill colour of each zone kind. */
export const ZONE_COLORS: Record<ZoneKind, string> = {
  road: '#3a3f4b',
  sidewalk: '#c9c4b8',
  lot: '#77746e', // dark enough for the cream rim and light enough for the dark outline to both reach 3:1
  park: '#5fa35a',
  plaza: '#b7b2a6',
};

/**
 * The ground outside the map: a muted deep-water blue. It must never read as extra park, so it shares no hue
 * with the grass, and it is lighter and bluer than the road so the city edge is unmistakable.
 */
export const OUTSIDE_COLOR = '#2f6a82';

/** Kerb, dashed lane and plaza parking-line colours, drawn on the same ground mesh. */
export const MARK_COLORS = {
  kerb: '#a8a296',
  lane: '#e7d9a8',
  parking: '#f2efe6',
} as const;

function channel(v: number): number {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** WCAG contrast ratio of two sRGB hex colours, from 1 (same) to 21 (black on white). */
export function contrastRatio(a: string, b: string): number {
  const [la, lb] = [luminance(a), luminance(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Rim colour of rival i (UI-SPEC Rival rim colours), in the same order as RIVAL_NAMES. The player keeps the cream rim. */
export const RIVAL_RIM_COLORS: readonly string[] = [
  '#ff9a33', // orange
  '#2fe0ff', // cyan
  '#ff5cae', // pink
  '#8dff3d', // lime
  '#d68cff', // violet
  '#ff5252', // red
  '#6f93ff', // periwinkle
];

/**
 * Brightness gain on every model's base colour map (UI-SPEC Lighting and shading): the Lambert models read
 * darker than the primitives they replace, so the material colour is white times this, one value for the
 * whole set. Tune it in the phone pass; never per model (a dark model gets its own texture gain in the pipeline).
 */
export const MODEL_ALBEDO_GAIN = 1.2;
