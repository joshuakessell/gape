import { type PropDef, fitScale, hullSize } from '@gape/shared';
import { BufferAttribute, BufferGeometry, type InterleavedBufferAttribute, type Mesh } from 'three';
import type { ModelEntry } from '../content/models';

type Source = BufferAttribute | InterleavedBufferAttribute;

// The pipeline output is quantised (normalised int16 positions plus a scale and translation on the mesh
// node). Reading through getX/getY/getZ denormalises each value, and the node's world matrix undoes the
// quantisation transform. The pipeline already put the x/z anchor at the origin and the base at y = 0, so
// nothing is re-centred here.

function toFloat32(source: Source, size: 2 | 3): BufferAttribute {
  const out = new Float32Array(source.count * size);
  for (let i = 0; i < source.count; i++) {
    out[i * size] = source.getX(i);
    out[i * size + 1] = source.getY(i);
    if (size === 3) out[i * size + 2] = source.getZ(i);
  }
  return new BufferAttribute(out, size);
}

/** A Float32 copy of the mesh's position, normal, uv and index with the node transform applied. */
export function bakeMesh(mesh: Mesh): BufferGeometry {
  mesh.updateWorldMatrix(true, false);
  const { position, normal, uv } = mesh.geometry.attributes;
  const baked = new BufferGeometry();
  if (position) baked.setAttribute('position', toFloat32(position, 3));
  if (normal) baked.setAttribute('normal', toFloat32(normal, 3));
  if (uv) baked.setAttribute('uv', toFloat32(uv, 2));
  if (mesh.geometry.index) baked.setIndex(mesh.geometry.index.clone());
  return baked.applyMatrix4(mesh.matrixWorld);
}

export interface FitRequest {
  geometry: BufferGeometry;
  entry: ModelEntry;
  def: PropDef;
}

/**
 * A copy of a baked model scaled uniformly into the archetype's hull and moved so its base sits on the hull
 * bottom (the pose buffer stores hull centres, so the hull is centred on y = 0).
 */
export function fitToHull({ geometry, entry, def }: FitRequest): BufferGeometry {
  const hull = hullSize(def);
  const [w, h, d] = entry.bbox;
  const scale = fitScale({ w, h, d }, hull, entry.fit);
  return geometry.clone().scale(scale, scale, scale).translate(0, -hull.h / 2, 0);
}
