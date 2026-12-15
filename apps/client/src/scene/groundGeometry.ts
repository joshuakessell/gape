import type { CityModel, Rect } from '@gape/shared';
import { BufferAttribute, BufferGeometry, Color } from 'three';
import { OUTSIDE_COLOR, ZONE_COLORS } from './palette';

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

/** One quad per zone, then four outside quads out to bounds + margin, all facing up. */
export function buildGroundGeometry(city: CityModel, margin: number): GroundBuild {
  const zones = zoneQuads(city);
  const outside = outsideQuads(city, margin);
  return { geometry: toGeometry([...zones, ...outside]), zones: zones.length, outside: outside.length };
}
