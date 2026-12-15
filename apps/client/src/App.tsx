import { Stats } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useState } from 'react';
import { TouchLayer } from './input/TouchLayer';
import { PhysicsReadout } from './ui/PhysicsReadout';
import { Scene } from './scene/Scene';
import { ScreenRoot } from './ui/ScreenRoot';
import { WebGlError } from './ui/WebGlError';
import { canUseWebGL } from './ui/webgl';

export function App() {
  const [webgl] = useState(() => canUseWebGL());
  if (!webgl) return <WebGlError />;
  return (
    <>
      <Canvas dpr={[1, 1.5]} shadows={false} gl={{ antialias: true }}>
        <color attach="background" args={['#1a1f2b']} />
        <Scene />
        {import.meta.env.DEV && <Stats />}
      </Canvas>
      <TouchLayer />
      <ScreenRoot />
      {import.meta.env.DEV && <PhysicsReadout />}
    </>
  );
}
