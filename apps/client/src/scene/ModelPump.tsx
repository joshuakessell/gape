import { useFrame, useThree } from '@react-three/fiber';
import type { Texture } from 'three';
import type { LoadedModel } from '../models/build';
import { pumpOnce } from '../models/pump';

/** Drives the model upload pump from the render loop: one decoded model is uploaded and swapped in per frame. */
export function ModelPump() {
  const gl = useThree((s) => s.gl);
  useFrame(() => {
    pumpOnce((model: LoadedModel) => {
      const map = (model.material as { map?: Texture | null }).map;
      if (map) gl.initTexture(map);
    });
  });
  return null;
}
