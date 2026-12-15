import { OrthographicCamera } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { Vector3, type OrthographicCamera as ThreeOrthoCamera } from 'three';
import { getEpoch } from '../game/session';
import { holeState } from '../holeState';
import { CAMERA_FAR, CAMERA_NEAR, CAMERA_OFFSET, CAMERA_PULLBACK, zoomForViewport } from './cameraConfig';
import { updateVisibleChunks } from './propCulling';

// Fixed Diablo-style isometric offset, pulled back along the same direction so the near and far planes
// never clip a tower or the pit (an orthographic picture does not change with distance); the camera
// lerp-follows the hole and looks at it every frame. Scratch vectors are module-level to avoid
// per-frame allocation (there is only ever one camera).
const OFFSET = new Vector3(CAMERA_OFFSET.x, CAMERA_OFFSET.y, CAMERA_OFFSET.z).multiplyScalar(CAMERA_PULLBACK);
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

/** Ease the view out with the hole; also picks up a rotation (the short side changed) on the next frame. */
function applyZoom(cam: ThreeOrthoCamera, width: number, height: number): void {
  const zoom = zoomForViewport(width, height, holeState.growth.radius);
  if (Math.abs(zoom - cam.zoom) <= 1e-4) return;
  cam.zoom = zoom;
  cam.updateProjectionMatrix();
}

export function CameraRig() {
  const camRef = useRef<ThreeOrthoCamera>(null);
  const epochRef = useRef<number>(getEpoch());
  useFrame((state, dt) => {
    if (!camRef.current) return;
    applyZoom(camRef.current, state.size.width, state.size.height);
    followHole(camRef.current, dt, epochRef);
    updateVisibleChunks(camRef.current);
  });

  return (
    <OrthographicCamera
      ref={camRef}
      makeDefault
      position={[OFFSET.x, OFFSET.y, OFFSET.z]}
      near={CAMERA_NEAR}
      far={CAMERA_FAR}
    />
  );
}
