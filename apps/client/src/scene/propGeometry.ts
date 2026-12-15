import { BoxGeometry, type BufferGeometry, Color, ConeGeometry, CylinderGeometry, Float32BufferAttribute } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type PropDef, type PropPart, partsOf } from '@gape/shared';

function shapeOf(p: PropPart): BufferGeometry {
  if (p.shape === 'box') return new BoxGeometry(p.halfX * 2, p.height, (p.halfZ ?? p.halfX) * 2);
  if (p.shape === 'cone') return new ConeGeometry(p.halfX, p.height, 10);
  return new CylinderGeometry(p.halfX, p.halfX, p.height, 14);
}

function paint(g: BufferGeometry, hex: string): void {
  const c = new Color(hex); // converted to the linear working space, like the ground colours
  const n = g.getAttribute('position').count;
  g.setAttribute('color', new Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
}

function partGeometry(p: PropPart): BufferGeometry {
  const g = shapeOf(p);
  g.translate(p.offset.x, p.offset.y, p.offset.z);
  paint(g, p.color);
  return g;
}

/**
 * One geometry per archetype, centred on the body origin (the pose buffer stores hull centres): every part is
 * built, moved to its offset, given a per-vertex colour and merged, so an archetype is one draw call.
 */
export function geometryFor(def: PropDef): BufferGeometry {
  const parts = partsOf(def).map(partGeometry);
  const merged = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  if (!merged) throw new Error(`could not merge the parts of prop ${def.id}`);
  return merged;
}
