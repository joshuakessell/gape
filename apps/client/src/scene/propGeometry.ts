import { BoxGeometry, type BufferGeometry, ConeGeometry, CylinderGeometry } from 'three';
import type { PropDef } from '@gape/shared';

/** Primitive geometry centred on its origin (the pose buffer stores body centres), footprint ≈ def.footprintRadius. */
export function geometryFor(def: PropDef): BufferGeometry {
  const r = def.footprintRadius;
  const h = def.height;
  if (def.shape === 'box') return new BoxGeometry(r * 2, h, r * 2);
  if (def.shape === 'cone') return new ConeGeometry(r, h, 10);
  return new CylinderGeometry(r, r, h, 14);
}
