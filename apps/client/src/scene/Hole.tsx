import { MAX_HOLES } from '@gape/shared';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { type Mesh, type MeshBasicMaterial, TorusGeometry } from 'three';
import { decayPulse } from '../game/stageFx';
import { type HoleDraw, fillHoleList, makeHoleList } from './holeList';
import { RIM_COLOR } from './holeShader';
import { REDUCED_MOTION } from './reducedMotion';

// The lip scale pop is motion, so players who ask for reduced motion skip it (the
// rim colour decay stays, and the ground shader's rim stops widening).

/** The rim lip grows by at most this fraction at the peak of a stage-up pulse. */
const LIP_POP = 0.12;

/** Lips draw after every other opaque object. Bigger holes draw later. */
const LIP_ORDER = 10;

/**
 * The player's lip ignores the depth test, so towers and buildings never hide your own rim (Phase 3).
 * A rival's lip is depth tested, so a rival under a building is hidden with it instead of floating on the roof.
 */
export const lipDepthTest = (slot: number): boolean => slot !== 0;

/** Show a lip over a hole: position, pulse-scaled size, rim colour (only written when it changed) and draw order. */
function placeLip(mesh: Mesh, hole: HoleDraw, slot: number): void {
  const r = hole.radius * (REDUCED_MOTION ? 1 : 1 + LIP_POP * hole.pulse);
  mesh.visible = true;
  mesh.position.set(hole.x, 0.02, hole.z);
  mesh.scale.set(r, r, r);
  mesh.renderOrder = LIP_ORDER + slot;
  const material = mesh.material as MeshBasicMaterial;
  if (!material.color.equals(hole.rim)) material.color.copy(hole.rim);
}

/** One lip mesh slot; only the player's slot is visible before the first frame. */
function lipSlot(i: number, geometry: TorusGeometry, refs: (Mesh | null)[]) {
  return (
    <mesh
      key={i}
      ref={(m) => {
        refs[i] = m;
      }}
      rotation-x={-Math.PI / 2}
      renderOrder={LIP_ORDER + i}
      geometry={geometry}
      visible={i === 0}
    >
      <meshBasicMaterial color={RIM_COLOR} depthTest={lipDepthTest(i)} />
    </mesh>
  );
}

/** Hide every lip slot at or above the live count; show and place the rest. */
function updateLips(meshes: (Mesh | null)[], list: HoleDraw[], count: number): void {
  meshes.forEach((mesh, i) => {
    const hole = list[i];
    if (!mesh) return;
    if (i < count && hole) placeLip(mesh, hole, i);
    else mesh.visible = false;
  });
}

// A thin torus "rim lip" per hole in its rim colour, sitting just above the ground to read as a raised edge.
// One slot per possible hole; slots at or above the live count are hidden. No React state per frame.
export function Holes() {
  const meshes = useRef<(Mesh | null)[]>([]);
  const list = useMemo(() => makeHoleList(), []);
  const geometry = useMemo(() => new TorusGeometry(1, 0.06, 12, 48), []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame((_, dt) => {
    // The one place the stage-up pulse decays: once per rendered frame.
    decayPulse(dt);
    updateLips(meshes.current, list, fillHoleList(list));
  });

  return <>{Array.from({ length: MAX_HOLES }, (_, i) => lipSlot(i, geometry, meshes.current))}</>;
}
