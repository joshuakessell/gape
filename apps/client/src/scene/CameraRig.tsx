import { OrthographicCamera } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { Vector3, type OrthographicCamera as ThreeOrthoCamera } from 'three';
import { getEpoch } from '../game/session';
import { holeState } from '../holeState';
import { CAMERA_OFFSET } from './cameraConfig';

// Fixed Diablo-style isometric offset; the camera lerp-follows the hole and
// looks at it every frame. Scratch vectors are module-level to avoid per-frame
// allocation (there is only ever one camera).
const OFFSET = new Vector3(CAMERA_OFFSET.x, CAMERA_OFFSET.y, CAMERA_OFFSET.z);
const FOLLOW = 6;
const focus = new Vector3();
const desired = new Vector3();

export function CameraRig() {
  const camRef = useRef<ThreeOrthoCamera>(null);
  const epochRef = useRef<number>(getEpoch());

  useFrame((_, dt) => {
    const cam = camRef.current;
    if (!cam) return;
    focus.set(holeState.pos.x, 0, holeState.pos.z);
    desired.copy(focus).add(OFFSET);
    if (getEpoch() !== epochRef.current) {
      // A reset snaps straight to the hole instead of gliding across the map.
      cam.position.copy(desired);
      epochRef.current = getEpoch();
    } else {
      cam.position.lerp(desired, 1 - Math.exp(-FOLLOW * dt));
    }
    cam.lookAt(focus);
  });

  return <OrthographicCamera ref={camRef} makeDefault position={[CAMERA_OFFSET.x, CAMERA_OFFSET.y, CAMERA_OFFSET.z]} zoom={22} near={0.1} far={200} />;
}
