import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { type ModelEntry, modelUrl } from '../content/models';
import { type LoadedModel, buildModel } from './build';

// The only module that imports the glTF loader and the meshopt decoder. game/modelBoot.ts reaches it through
// one dynamic import, so both land in a lazy chunk and the entry download carries none of their code.

let loader: GLTFLoader | null = null;

async function gltfLoader(): Promise<GLTFLoader> {
  if (loader) return loader;
  await MeshoptDecoder.ready;
  loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return loader;
}

/** Fetch, decode and build one model. The URL comes only from the validated bundled index. */
export async function loadModel(entry: ModelEntry): Promise<LoadedModel> {
  const gltf = await (await gltfLoader()).loadAsync(modelUrl(entry));
  return buildModel(gltf.scene, entry);
}
