import type { PropDef } from '@gape/shared';
import type { BufferGeometry, Material, Mesh, Object3D, Texture } from 'three';
import { MANIFEST } from '../content/manifest';
import type { ModelEntry } from '../content/models';
import { bakeMesh, fitToHull } from './bake';
import { configureModelTexture, modelMaterial } from './material';

export interface LoadedModel {
  id: string;
  material: Material;
  /** One fitted geometry per archetype the model serves (its own, plus each `alsoFor`). */
  geometries: ReadonlyMap<string, BufferGeometry>;
}

const DEFS: ReadonlyMap<string, PropDef> = new Map(MANIFEST.props.map((p) => [p.id, p]));

function firstMesh(root: Object3D): Mesh {
  let found: Mesh | undefined;
  root.traverse((node) => {
    if (!found && (node as Mesh).isMesh) found = node as Mesh;
  });
  if (!found) throw new Error('model has no mesh');
  return found;
}

function baseColorMap(mesh: Mesh): Texture {
  const map = (mesh.material as { map?: Texture | null }).map;
  if (!map) throw new Error('model has no base colour map');
  return map;
}

function defOf(archetype: string): PropDef {
  const def = DEFS.get(archetype);
  if (!def) throw new Error(`no archetype "${archetype}"`);
  return def;
}

/**
 * Turn a parsed glTF scene into a loaded model: bake the first mesh once, fit one geometry per served
 * archetype, and make the shared-recipe material. Only the intermediate baked geometry is disposed.
 */
export function buildModel(root: Object3D, entry: ModelEntry): LoadedModel {
  const mesh = firstMesh(root);
  const material = modelMaterial(configureModelTexture(baseColorMap(mesh)), { doubleSided: entry.doubleSided });
  const baked = bakeMesh(mesh);
  const geometries = new Map<string, BufferGeometry>();
  try {
    for (const archetype of [entry.archetype, ...entry.alsoFor]) {
      geometries.set(archetype, fitToHull({ geometry: baked, entry, def: defOf(archetype) }));
    }
  } finally {
    baked.dispose(); // also when a fit throws, so a failed model leaves no intermediate geometry behind
  }
  return { id: entry.id, material, geometries };
}
