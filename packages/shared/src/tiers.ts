/** A growth tier the hole passes through; the index labels its size. */
export interface Tier {
  index: number;
  name: string;
}

// growth.ts advances tier on score thresholds from stages.ts, and growth.state.tier
// indexes this list; the HUD reads TIERS[tier].name. Each stage's opening radius
// lives in STAGES (stages.ts); the hole's drawn radius is eased toward it.
export const TIERS: readonly Tier[] = [
  { index: 0, name: 'pothole' },
  { index: 1, name: 'manhole' },
  { index: 2, name: 'sinkhole' },
  { index: 3, name: 'crater' },
  { index: 4, name: 'abyss' },
];
