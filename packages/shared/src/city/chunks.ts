import type { ContentManifest } from '../manifest.js';
import type { Vec2 } from '../vec2.js';
import type { Chunk, ChunkedProp, CityParams, ZonedProp } from './types.js';
import { halfExtent } from './zones.js';

/** The chunk grid: `perSide` x `perSide` square cells of `size`, centred on the origin (`half` is half the map). */
export interface ChunkGrid {
  perSide: number;
  size: number;
  half: number;
}

/** Two chunks per block per side, so a chunk is half a block wide (14.75 units for the game city). */
export function chunkGrid(params: CityParams): ChunkGrid {
  const perSide = 2 * params.blocks;
  const half = halfExtent(params);
  return { perSide, size: (2 * half) / perSide, half };
}

const clampIndex = (i: number, perSide: number): number => Math.min(perSide - 1, Math.max(0, i));

/** The chunk index (column plus per side times row) of a point, clamped to the grid on each axis. */
export function chunkOf(grid: ChunkGrid, x: number, z: number): number {
  const col = clampIndex(Math.floor((x + grid.half) / grid.size), grid.perSide);
  const row = clampIndex(Math.floor((z + grid.half) / grid.size), grid.perSide);
  return col + grid.perSide * row;
}

/** The columns and rows a circle's bounding square overlaps, clamped to the grid. */
export interface ChunkSpan {
  colMin: number;
  colMax: number;
  rowMin: number;
  rowMax: number;
}

/** The chunk columns and rows overlapping a circle: a bounded block to loop for a prop lookup. */
export function chunkSpan(grid: ChunkGrid, center: Vec2, radius: number): ChunkSpan {
  const at = (v: number) => clampIndex(Math.floor((v + grid.half) / grid.size), grid.perSide);
  return { colMin: at(center.x - radius), colMax: at(center.x + radius), rowMin: at(center.z - radius), rowMax: at(center.z + radius) };
}

function emptyChunk(grid: ChunkGrid, index: number): Chunk {
  const x0 = -grid.half + (index % grid.perSide) * grid.size;
  const z0 = -grid.half + Math.floor(index / grid.perSide) * grid.size;
  return { index, rect: { x0, z0, x1: x0 + grid.size, z1: z0 + grid.size }, first: 0, count: 0, top: 0 };
}

function buildChunks(grid: ChunkGrid, props: readonly ChunkedProp[], heights: Map<string, number>): Chunk[] {
  const chunks = Array.from({ length: grid.perSide * grid.perSide }, (_, i) => emptyChunk(grid, i));
  for (const p of props) {
    const c = chunks[p.chunk]!;
    c.count += 1;
    c.top = Math.max(c.top, heights.get(p.defId) ?? 0);
  }
  let next = 0;
  for (const c of chunks) {
    c.first = next;
    next += c.count;
  }
  return chunks;
}

/**
 * Sort props stably by chunk and renumber their uids to the new index, so each chunk owns a
 * contiguous uid range; returns the props with their chunk set and every chunk (empty ones included).
 */
export function assignChunks(
  props: readonly ZonedProp[],
  grid: ChunkGrid,
  manifest: ContentManifest,
): { props: ChunkedProp[]; chunks: Chunk[] } {
  const tagged = props.map((p) => ({ p, chunk: chunkOf(grid, p.pos.x, p.pos.z) }));
  tagged.sort((a, b) => a.chunk - b.chunk);
  const sorted = tagged.map(({ p, chunk }, uid) => ({ ...p, uid, chunk }));
  const heights = new Map(manifest.props.map((d) => [d.id, d.height]));
  return { props: sorted, chunks: buildChunks(grid, sorted, heights) };
}
