import { type CityModel, type Rect, type Zone, blockStart } from '@gape/shared';
import { BufferAttribute, BufferGeometry, Color } from 'three';
import { MARK_COLORS, OUTSIDE_COLOR, ZONE_COLORS } from './palette';

// The whole city ground as one indexed, vertex-coloured mesh in world XZ, so the
// hole shader cuts through every zone with one draw call and no mesh rotation.

/** Heights of the ground layers; the hole lip mesh sits above all of them at y 0.02. */
export const GROUND_LAYERS = { zones: 0, kerbs: 0.008, marks: 0.012 } as const;

interface Quad {
  rect: Rect;
  y: number;
  color: Color;
}

/** The built geometry and how many quads of each group it holds. */
export interface GroundBuild {
  geometry: BufferGeometry;
  zones: number;
  outside: number;
  marks: number;
}

function zoneQuads(city: CityModel): Quad[] {
  return city.zones.map((z) => ({ rect: z.rect, y: GROUND_LAYERS.zones, color: new Color(ZONE_COLORS[z.kind]) }));
}

/** Four strips framing the city out to margin past its bounds, without overlapping each other. */
function outsideQuads(city: CityModel, margin: number): Quad[] {
  const { halfW, halfH } = city.bounds;
  const [w, h] = [halfW + margin, halfH + margin];
  const rects: Rect[] = [
    { x0: -w, z0: -h, x1: w, z1: -halfH },
    { x0: -w, z0: halfH, x1: w, z1: h },
    { x0: -w, z0: -halfH, x1: -halfW, z1: halfH },
    { x0: halfW, z0: -halfH, x1: w, z1: halfH },
  ];
  return rects.map((rect) => ({ rect, y: GROUND_LAYERS.zones, color: new Color(OUTSIDE_COLOR) }));
}

const KERB_WIDTH = 0.15;
const LANE_WIDTH = 0.15;
const DASH_LENGTH = 2;
const DASH_START = 1;
const DASH_PERIOD = 4;
const DASH_END_GAP = 1;
const LINE_WIDTH = 0.12;
const LINE_LENGTH = 3;
const LINE_PERIOD = 2.5;
const LINE_START = 1.25;

function tagged(rects: Rect[], y: number, hex: string): Quad[] {
  return rects.map((rect) => ({ rect, y, color: new Color(hex) }));
}

/** Kerb strips along each block's outer edge: the two along x at full width, the two along z between them. */
function kerbRects(city: CityModel): Rect[] {
  const { blocks, block } = city.params;
  const k = KERB_WIDTH;
  return city.uses.flatMap((_, i) => {
    const [x0, z0] = [blockStart(city.params, i % blocks), blockStart(city.params, Math.floor(i / blocks))];
    const [x1, z1] = [x0 + block, z0 + block];
    return [
      { x0, z0, x1, z1: z0 + k },
      { x0, z0: z1 - k, x1, z1 },
      { x0, z0: z0 + k, x1: x0 + k, z1: z1 - k },
      { x0: x1 - k, z0: z0 + k, x1, z1: z1 - k },
    ];
  });
}

/** Dashes down the centreline of one road segment, starting DASH_START in and stopping DASH_END_GAP short. */
function dashRects(zone: Zone): Rect[] {
  const { rect, axis } = zone;
  const alongX = axis === 'x';
  const [a0, a1] = alongX ? [rect.x0, rect.x1] : [rect.z0, rect.z1];
  const mid = alongX ? (rect.z0 + rect.z1) / 2 : (rect.x0 + rect.x1) / 2;
  const out: Rect[] = [];
  for (let s = a0 + DASH_START; s + DASH_LENGTH <= a1 - DASH_END_GAP; s += DASH_PERIOD) {
    const across = [mid - LANE_WIDTH / 2, mid + LANE_WIDTH / 2] as const;
    out.push(alongX ? { x0: s, z0: across[0], x1: s + DASH_LENGTH, z1: across[1] } : { x0: across[0], z0: s, x1: across[1], z1: s + DASH_LENGTH });
  }
  return out;
}

/** Parking stalls running in from a plaza's two edges along z, every LINE_PERIOD along x. */
function parkingRects(zone: Zone): Rect[] {
  const { x0, z0, x1, z1 } = zone.rect;
  const out: Rect[] = [];
  for (let x = x0 + LINE_START; x <= x1 - LINE_START; x += LINE_PERIOD) {
    const [a, b] = [x - LINE_WIDTH / 2, x + LINE_WIDTH / 2];
    out.push({ x0: a, z0, x1: b, z1: z0 + LINE_LENGTH }, { x0: a, z0: z1 - LINE_LENGTH, x1: b, z1 });
  }
  return out;
}

/** Marks come after every zone and outside quad, so they win any depth tie in the one draw call. */
function markQuads(city: CityModel): Quad[] {
  const roads = city.zones.filter((z) => z.kind === 'road' && !z.intersection);
  const plazas = city.zones.filter((z) => z.kind === 'plaza');
  return [
    ...tagged(kerbRects(city), GROUND_LAYERS.kerbs, MARK_COLORS.kerb),
    ...tagged(roads.flatMap(dashRects), GROUND_LAYERS.marks, MARK_COLORS.lane),
    ...tagged(plazas.flatMap(parkingRects), GROUND_LAYERS.marks, MARK_COLORS.parking),
  ];
}

interface Buffers {
  position: Float32Array;
  color: Float32Array;
  index: Uint32Array;
}

function fillQuad(buf: Buffers, n: number, quad: Quad): void {
  const { x0, z0, x1, z1 } = quad.rect;
  const corners = [x0, z0, x0, z1, x1, z1, x1, z0];
  for (let c = 0; c < 4; c++) {
    const v = n * 4 + c;
    buf.position.set([corners[c * 2]!, quad.y, corners[c * 2 + 1]!], v * 3);
    buf.color.set([quad.color.r, quad.color.g, quad.color.b], v * 3);
  }
  const base = n * 4;
  buf.index.set([base, base + 1, base + 2, base, base + 2, base + 3], n * 6);
}

function toGeometry(quads: Quad[]): BufferGeometry {
  const buf: Buffers = {
    position: new Float32Array(quads.length * 12),
    color: new Float32Array(quads.length * 12),
    index: new Uint32Array(quads.length * 6),
  };
  quads.forEach((quad, n) => fillQuad(buf, n, quad));
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(buf.position, 3));
  geometry.setAttribute('aColor', new BufferAttribute(buf.color, 3));
  geometry.setIndex(new BufferAttribute(buf.index, 1));
  return geometry;
}

/** One quad per zone, four outside quads out to bounds + margin, then kerbs, lane dashes and parking lines, all facing up. */
export function buildGroundGeometry(city: CityModel, margin: number): GroundBuild {
  const zones = zoneQuads(city);
  const outside = outsideQuads(city, margin);
  const marks = markQuads(city);
  const geometry = toGeometry([...zones, ...outside, ...marks]);
  return { geometry, zones: zones.length, outside: outside.length, marks: marks.length };
}
