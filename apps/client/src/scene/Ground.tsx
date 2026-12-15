import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { ShaderMaterial } from 'three';
import { stageFx } from '../game/stageFx';
import { holeState, PLAY_BOUNDS } from '../holeState';
import { GROUND_MARGIN } from './cameraConfig';
import { REDUCED_MOTION } from './reducedMotion';
import { type HoleUniforms, holeFragmentShader, holeVertexShader, makeHoleUniforms } from './holeShader';

const SIZE = (Math.max(PLAY_BOUNDS.halfW, PLAY_BOUNDS.halfH) + GROUND_MARGIN) * 2;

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
  useFrame(() => syncUniforms(matRef.current));

  return (
    <mesh rotation-x={-Math.PI / 2}>
      <planeGeometry args={[SIZE, SIZE, 1, 1]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={holeVertexShader}
        fragmentShader={holeFragmentShader}
        uniforms={initialUniforms}
      />
    </mesh>
  );
}
