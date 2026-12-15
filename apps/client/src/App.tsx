import { Stats } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useState } from 'react';
import { TouchLayer } from './input/TouchLayer';
import { PhysicsReadout } from './ui/PhysicsReadout';
import { ModelWarmup } from './scene/ModelWarmup';
import { Quality } from './scene/Quality';
import { deviceEnv, readStartDpr } from './scene/qualityState';
import { Scene } from './scene/Scene';
import { ScreenRoot } from './ui/ScreenRoot';
import { WebGlError } from './ui/WebGlError';
import { canUseWebGL } from './ui/webgl';

export function App() {
  const [webgl] = useState(() => canUseWebGL());
  const [dpr] = useState(() => readStartDpr(deviceEnv()));
  if (!webgl) return <WebGlError />;
  return (
    <>
      <Canvas dpr={dpr} shadows={false} gl={{ antialias: true }}>
        <color attach="background" args={['#1a1f2b']} />
        <Scene />
        <ModelWarmup />
        <Quality />
        {import.meta.env.DEV && <Stats />}
      </Canvas>
      <TouchLayer />
      <ScreenRoot />
      {import.meta.env.DEV && <PhysicsReadout />}
    </>
  );
}
