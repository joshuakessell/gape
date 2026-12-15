import { useFrame, useThree } from '@react-three/fiber';
import type { Texture } from 'three';
import type { LoadedModel } from '../models/build';
import { pumpOnce } from '../models/pump';
import { disturbQuality } from './qualityState';

/** Drives the model upload pump from the render loop: one decoded model is uploaded and swapped in per frame. */
export function ModelPump() {
  const gl = useThree((s) => s.gl);
  useFrame(() => {
    const upload = (model: LoadedModel): void => {
      const map = (model.material as { map?: Texture | null }).map;
      if (map) gl.initTexture(map);
    };
    // An upload is a one-off spike: tell the DPR governor to ignore the frames around it.
    if (pumpOnce(upload)) disturbQuality(performance.now());
  });
  return null;
}
