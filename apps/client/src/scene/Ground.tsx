import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { ShaderMaterial } from 'three';
import { CITY } from '../content/city';
import { GROUND_MARGIN } from './cameraConfig';
import { buildGroundGeometry } from './groundGeometry';
import { REDUCED_MOTION } from './reducedMotion';
import { type HoleDraw, fillHoleList, makeHoleList } from './holeList';
import {
  type HoleUniforms,
  holeFragmentShader,
  holeVertexShader,
  makeHoleUniforms,
  writeHoleUniforms,
} from './holeShader';

// Read uniforms straight off the material so updates reach the GPU regardless of
// how R3F applies the initial `uniforms` prop.
function syncUniforms(mat: ShaderMaterial | null, list: HoleDraw[]): void {
  const u = mat?.uniforms as HoleUniforms | undefined;
  if (u) writeHoleUniforms(u, list, fillHoleList(list));
}

export function Ground() {
  const matRef = useRef<ShaderMaterial>(null);
  const initialUniforms = useMemo(() => makeHoleUniforms(REDUCED_MOTION), []); // seeds the material once
  const list = useMemo(() => makeHoleList(), []);
  const geometry = useMemo(() => buildGroundGeometry(CITY, GROUND_MARGIN).geometry, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(() => syncUniforms(matRef.current, list));

  return (
    <mesh geometry={geometry}>
      <shaderMaterial
        ref={matRef}
        vertexShader={holeVertexShader}
        fragmentShader={holeFragmentShader}
        uniforms={initialUniforms}
      />
    </mesh>
  );
}
