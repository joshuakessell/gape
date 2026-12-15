import { useFrame } from '@react-three/fiber';
import { stepGame } from '../game/gameLoop';
import { useHoleControls } from '../input/useHoleControls';
import { CameraRig } from './CameraRig';
import { Ground } from './Ground';
import { Holes } from './Hole';
import { ModelPump } from './ModelPump';
import { Props } from './Props';
import { RivalLabelDriver } from './RivalLabelDriver';

// Props use Lambert shading, so the scene now has a hemisphere fill + key light.
// (The ground shader and rim torus stay unlit and ignore these.)
export function Scene() {
  useHoleControls();
  // Priority -1: simulate before the render-side frame callbacks, without
  // taking over rendering (R3F only goes manual for priority above 0).
  useFrame((_, dt) => stepGame(dt), -1);
  return (
    <>
      <hemisphereLight args={['#cfe0ff', '#3a3a3a', 0.6]} />
      <directionalLight position={[12, 18, 6]} intensity={1.5} />
      <CameraRig />
      <RivalLabelDriver />
      <Ground />
      <Props />
      <ModelPump />
      <Holes />
    </>
  );
}
