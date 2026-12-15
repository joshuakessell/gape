// What a rival can see: the best prop it could swallow right now, within its sense circle.
// Reads only the chunks under the circle (each prop belongs to its seeded home chunk) and judges each prop at its live
// pose, so a prop is found by its home chunk and measured where it lies now. A prop shoved into the circle from outside its home chunk's range is missed.
import {
  type Chunk,
  type HoleCore,
  type PropPick,
  STAGES,
  chunkGrid,
  chunkSpan,
  classRank,
  propUtility,
  senseRadius,
} from '@gape/shared';
import { CITY, CITY_PARAMS } from '../content/city';
import { MANIFEST } from '../content/manifest';
import { POSE_STRIDE, placedProps, poses, propPhases } from './propsRuntime';

const GRID = chunkGrid(CITY_PARAMS);
const DEFS = new Map(MANIFEST.props.map((d) => [d.id, d]));

// Per prop uid, computed once: the rank of its class and what it pays.
const RANKS = Float64Array.from(placedProps, (p) => classRank(DEFS.get(p.defId)?.class ?? ''));
const POINTS = Float64Array.from(placedProps, (p) => DEFS.get(p.defId)?.points ?? 0);

/** One scan: the circle, the highest class rank allowed, and the best value found so far. */
interface Scan {
  x: number;
  z: number;
  reach: number;
  maxRank: number;
  best: number;
  out: PropPick;
}

function consider(scan: Scan, uid: number): void {
  if (propPhases.get(uid) !== 'rest' || RANKS[uid]! > scan.maxRank) return;
  const o = uid * POSE_STRIDE;
  const px = poses[o]!;
  const pz = poses[o + 2]!;
  const dist = Math.hypot(px - scan.x, pz - scan.z);
  if (dist > scan.reach) return;
  const value = propUtility(POINTS[uid]!, dist);
  if (value <= scan.best) return;
  scan.best = value;
  scan.out.pos.x = px;
  scan.out.pos.z = pz;
  scan.out.points = POINTS[uid]!;
}

function scanChunk(scan: Scan, chunk: Chunk): void {
  for (let uid = chunk.first; uid < chunk.first + chunk.count; uid++) consider(scan, uid);
}

/**
 * The most worthwhile resting prop this hole's stage can swallow inside its sense circle (points
 * per distance), written into `out` and returned; null when there is none. `out` is reused.
 */
export function bestProp(self: HoleCore, out: PropPick): PropPick | null {
  const reach = senseRadius(self.growth.radius);
  const maxRank = STAGES[self.growth.tier]?.maxClassRank ?? 0;
  const scan: Scan = { x: self.pos.x, z: self.pos.z, reach, maxRank, best: 0, out };
  const span = chunkSpan(GRID, self.pos, reach);
  for (let row = span.rowMin; row <= span.rowMax; row++) {
    for (let col = span.colMin; col <= span.colMax; col++) scanChunk(scan, CITY.chunks[col + GRID.perSide * row]!);
  }
  return scan.best > 0 ? out : null;
}
