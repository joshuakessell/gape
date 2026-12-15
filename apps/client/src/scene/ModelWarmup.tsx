import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { markWarmedUp, warmupMeshes } from '../models/warmup';

type Idle = (callback: () => void) => number;

/** The warm-up runs after at most this long even if the page never goes idle (a busy Title on a slow phone). */
const IDLE_TIMEOUT_MS = 2000;

/** requestIdleCallback where the browser has it, else a zero-delay timeout. */
const whenIdle: Idle = (callback) =>
  typeof requestIdleCallback === 'function'
    ? requestIdleCallback(callback, { timeout: IDLE_TIMEOUT_MS })
    : window.setTimeout(callback, 0);

const cancelIdle = (handle: number): void =>
  typeof cancelIdleCallback === 'function' ? cancelIdleCallback(handle) : window.clearTimeout(handle);

/**
 * Compiles the one model shader program in Title idle time. The hidden warm-up meshes stay mounted for the
 * session (they draw nothing), so the program is never released. A failed compile only warns: the game works
 * without it, at the cost of a possible hitch on the first model swap.
 */
export function ModelWarmup() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    const handle = whenIdle(() => {
      gl.compileAsync(scene, camera)
        .catch((error: unknown) => console.warn('model shader warm-up failed', error))
        .finally(markWarmedUp);
    });
    return () => cancelIdle(handle);
  }, [gl, scene, camera]);
  return (
    <>
      {warmupMeshes().map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </>
  );
}
