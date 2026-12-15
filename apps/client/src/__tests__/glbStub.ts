import { Texture } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Parse a committed GLB in node. Node has no image decoding, so a plugin registered ahead of the built-in
// texture handlers answers every texture request with an empty Texture. pluginCallbacks is a GLTFLoader
// internal; it is only touched here, so a three upgrade that moves it breaks one helper (RESEARCH Pitfall 15).
interface LoaderInternals {
  pluginCallbacks: Array<() => { name: string; loadTexture: () => Promise<Texture> }>;
}

export async function parseGlb(bytes: Uint8Array): Promise<GLTF> {
  await MeshoptDecoder.ready;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  (loader as unknown as LoaderInternals).pluginCallbacks.unshift(() => ({
    name: 'GAPE_stub_texture',
    loadTexture: () => Promise.resolve(new Texture()),
  }));
  const copy = new Uint8Array(bytes);
  return loader.parseAsync(copy.buffer, '');
}
