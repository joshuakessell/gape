import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Mesh } from 'three';
import { decayPulse, stageFx } from '../game/stageFx';
import { holeState } from '../holeState';
import { RIM_COLOR } from './holeShader';
import { REDUCED_MOTION } from './reducedMotion';

// The lip scale pop is motion, so players who ask for reduced motion skip it (the
// rim colour decay stays, and the ground shader's rim stops widening).

/** The rim lip grows by at most this fraction at the peak of a stage-up pulse. */
const LIP_POP = 0.12;

/** The lip draws after every other opaque object and ignores the depth test, so towers and buildings never hide the hole. */
const LIP_ORDER = 10;

// A thin torus "rim lip" in the rim colour that rides the hole, sitting just above
// the ground to read as a raised edge. Scaled by the hole radius each frame.
export function Hole() {
  const ref = useRef<Mesh>(null);

  useFrame((_, dt) => {
    // The one place the stage-up pulse decays: once per rendered frame.
    decayPulse(dt);
    const mesh = ref.current;
    if (!mesh) return;
    const r = holeState.growth.radius * (REDUCED_MOTION ? 1 : 1 + LIP_POP * stageFx.pulse);
    mesh.position.set(holeState.pos.x, 0.02, holeState.pos.z);
    mesh.scale.set(r, r, r);
  });

  return (
    <mesh ref={ref} rotation-x={-Math.PI / 2} renderOrder={LIP_ORDER}>
      <torusGeometry args={[1, 0.06, 12, 48]} />
      <meshBasicMaterial color={RIM_COLOR} depthTest={false} />
    </mesh>
  );
}
