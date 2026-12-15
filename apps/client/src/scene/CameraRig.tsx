import { OrthographicCamera } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import { Vector3, type OrthographicCamera as ThreeOrthoCamera } from 'three';
import { getEpoch } from '../game/session';
import { holeState } from '../holeState';
import { CAMERA_OFFSET, zoomForViewport } from './cameraConfig';

// Fixed Diablo-style isometric offset; the camera lerp-follows the hole and
// looks at it every frame. Scratch vectors are module-level to avoid per-frame
// allocation (there is only ever one camera).
const OFFSET = new Vector3(CAMERA_OFFSET.x, CAMERA_OFFSET.y, CAMERA_OFFSET.z);
const FOLLOW = 6;
const focus = new Vector3();
const desired = new Vector3();

/** Follow the hole; a reset (new epoch) snaps instead of gliding across the map. */
function followHole(cam: ThreeOrthoCamera, dt: number, epochRef: { current: number }): void {
  focus.set(holeState.pos.x, 0, holeState.pos.z);
  desired.copy(focus).add(OFFSET);
  if (getEpoch() !== epochRef.current) {
    cam.position.copy(desired);
    epochRef.current = getEpoch();
  } else {
    cam.position.lerp(desired, 1 - Math.exp(-FOLLOW * dt));
  }
  cam.lookAt(focus);
}

export function CameraRig() {
  const camRef = useRef<ThreeOrthoCamera>(null);
  const epochRef = useRef<number>(getEpoch());
  const size = useThree((s) => s.size);
  const zoom = zoomForViewport(size.width, size.height);
  // Rotation changes the short side; apply the new zoom on the next frame.
  useLayoutEffect(() => camRef.current?.updateProjectionMatrix(), [zoom]);
  useFrame((_, dt) => {
    if (camRef.current) followHole(camRef.current, dt, epochRef);
  });

  return (
    <OrthographicCamera
      ref={camRef}
      makeDefault
      position={[CAMERA_OFFSET.x, CAMERA_OFFSET.y, CAMERA_OFFSET.z]}
      zoom={zoom}
      near={0.1}
      far={200}
    />
  );
}
