import { useFrame } from '@react-three/fiber';
import { driveChips } from './chipDriver';

/**
 * Moves the rival name chips once per frame. Mount it after CameraRig: same-priority frame callbacks run
 * in mount order, so the camera's matrices are already current when the chips are placed.
 */
export function RivalLabelDriver() {
  useFrame((state) => driveChips(state.camera, state.size));
  return null;
}
