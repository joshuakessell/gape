import type { Vec2 } from '../vec2.js';
import type { SlotPattern, Zone } from './types.js';

type LinePattern = Extract<SlotPattern, { kind: 'line' }>;

/** Distances along a line of the given length: start, then every spacing while below the length. */
function stops(length: number, spacing: number, start: number): number[] {
  const out: number[] = [];
  for (let s = start; s < length; s += spacing) out.push(s);
  return out;
}

function lineSlots(zone: Zone, p: LinePattern): Vec2[] {
  const { x0, z0, x1, z1 } = zone.rect;
  const alongX = zone.axis === 'x';
  const length = alongX ? x1 - x0 : z1 - z0;
  const centre = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2;
  const offsets = p.offset === 0 ? [0] : [-p.offset, p.offset];
  const along = stops(length, p.spacing, p.start ?? p.spacing / 2);
  return offsets.flatMap((o) =>
    along.map((s) => (alongX ? { x: x0 + s, z: centre + o } : { x: centre + o, z: z0 + s })),
  );
}

/** Candidate positions for a pattern inside one zone. */
export function slotsFor(zone: Zone, pattern: SlotPattern): Vec2[] {
  return lineSlots(zone, pattern);
}
