import { OrthographicCamera } from 'three';
import { CAMERA_FAR, CAMERA_NEAR, CAMERA_OFFSET, CAMERA_PULLBACK, zoomForViewport } from '../scene/cameraConfig';

/** A camera built like drei's OrthographicCamera on a w x h canvas, following a hole at (x, z) at a radius. */
export function cameraAt(hole: { x: number; z: number }, radius: number, canvas = { w: 390, h: 844 }): OrthographicCamera {
  const { x, z } = hole;
  const { w, h } = canvas;
  const cam = new OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, CAMERA_NEAR, CAMERA_FAR);
  cam.zoom = zoomForViewport(w, h, radius);
  cam.position.set(x + CAMERA_OFFSET.x * CAMERA_PULLBACK, CAMERA_OFFSET.y * CAMERA_PULLBACK, z + CAMERA_OFFSET.z * CAMERA_PULLBACK);
  cam.lookAt(x, 0, z);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  return cam;
}
