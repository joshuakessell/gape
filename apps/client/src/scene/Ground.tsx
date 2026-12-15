import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { ShaderMaterial } from 'three';
import { stageFx } from '../game/stageFx';
import { CITY } from '../content/city';
import { holeState } from '../holeState';
import { GROUND_MARGIN } from './cameraConfig';
import { buildGroundGeometry } from './groundGeometry';
import { REDUCED_MOTION } from './reducedMotion';
import { type HoleUniforms, holeFragmentShader, holeVertexShader, makeHoleUniforms } from './holeShader';

// Read uniforms straight off the material so updates reach the GPU regardless of
// how R3F applies the initial `uniforms` prop.
function syncUniforms(mat: ShaderMaterial | null): void {
  const u = mat?.uniforms as HoleUniforms | undefined;
  if (!u) return;
  u.uHoleCenter.value.set(holeState.pos.x, holeState.pos.z);
  u.uHoleRadius.value = holeState.growth.radius;
  u.uPulse.value = stageFx.pulse;
}

export function Ground() {
  const matRef = useRef<ShaderMaterial>(null);
  const initialUniforms = useMemo(() => makeHoleUniforms(REDUCED_MOTION), []); // seeds the material once
  const geometry = useMemo(() => buildGroundGeometry(CITY, GROUND_MARGIN).geometry, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(() => syncUniforms(matRef.current));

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
