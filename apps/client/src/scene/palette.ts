import type { ZoneKind } from '@gape/shared';

// The city ground colours (UI-SPEC City palette), as sRGB hex. Kept free of three
// imports so node tests and the contrast check can load it.

/** Fill colour of each zone kind. */
export const ZONE_COLORS: Record<ZoneKind, string> = {
  road: '#3a3f4b',
  sidewalk: '#c9c4b8',
  lot: '#8d8a84',
  park: '#5fa35a',
  plaza: '#b7b2a6',
};

/** The ground outside the map: the Phase 2 ground colour. */
export const OUTSIDE_COLOR = '#3a7d44';
