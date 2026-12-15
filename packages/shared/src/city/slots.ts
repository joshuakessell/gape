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

function scatterSlots(zone: Zone, perArea: number, rng: () => number): Vec2[] {
  const { x0, z0, x1, z1 } = zone.rect;
  const count = Math.floor((x1 - x0) * (z1 - z0) * perArea + rng());
  const out: Vec2[] = [];
  for (let i = 0; i < count; i++) {
    const x = x0 + rng() * (x1 - x0);
    out.push({ x, z: z0 + rng() * (z1 - z0) });
  }
  return out;
}

/** Spacing / 2 from the low corner, then every spacing while inside; x outer, z inner. */
function gridSlots(zone: Zone, spacing: number): Vec2[] {
  const { x0, z0, x1, z1 } = zone.rect;
  const zs = stops(z1 - z0, spacing, spacing / 2);
  return stops(x1 - x0, spacing, spacing / 2).flatMap((x) => zs.map((z) => ({ x: x0 + x, z: z0 + z })));
}

/** Candidate positions for a pattern inside one zone; only `scatter` draws from the stream. */
export function slotsFor(zone: Zone, pattern: SlotPattern, rng: () => number): Vec2[] {
  if (pattern.kind === 'line') return lineSlots(zone, pattern);
  if (pattern.kind === 'scatter') return scatterSlots(zone, pattern.perArea, rng);
  if (pattern.kind === 'grid') return gridSlots(zone, pattern.spacing);
  const { x0, z0, x1, z1 } = zone.rect;
  return [{ x: (x0 + x1) / 2, z: (z0 + z1) / 2 }];
}
