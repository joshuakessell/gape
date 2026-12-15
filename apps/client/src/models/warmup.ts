import { BoxGeometry, DataTexture, InstancedMesh, RGBAFormat, UnsignedByteType } from 'three';
import { MODELS } from '../content/models';
import { configureModelTexture, modelMaterial } from './material';

// Every model material shares one shader program (three keys programs by parameters, not by material
// identity): Lambert, a base colour map, no vertex or instance colours, opaque, front or double sided. A hidden,
// zero-count mesh per side value that the model recipe uses lets the renderer compile that program in Title idle
// time, so the first real model swap, the first round and every later screen compile nothing.

let meshes: InstancedMesh[] | null = null;
let warmed = false;

function whiteTexture(): DataTexture {
  const texture = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, RGBAFormat, UnsignedByteType);
  texture.needsUpdate = true;
  return configureModelTexture(texture) as DataTexture;
}

function warmupMesh(doubleSided: boolean, geometry: BoxGeometry): InstancedMesh {
  const mesh = new InstancedMesh(geometry, modelMaterial(whiteTexture(), { doubleSided }), 1);
  mesh.count = 0;
  mesh.visible = false;
  mesh.frustumCulled = false;
  return mesh;
}

/** One hidden zero-count mesh per distinct doubleSided value in the model index, built once and kept. */
export function warmupMeshes(): readonly InstancedMesh[] {
  if (meshes) return meshes;
  const geometry = new BoxGeometry(1, 1, 1);
  const sides = [...new Set(MODELS.map((m) => m.doubleSided))];
  meshes = sides.map((doubleSided) => warmupMesh(doubleSided, geometry));
  return meshes;
}

export function warmupDone(): boolean {
  return warmed;
}

export function markWarmedUp(): void {
  warmed = true;
}
