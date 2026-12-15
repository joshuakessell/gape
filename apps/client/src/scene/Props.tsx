import { useFrame } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { type BufferAttribute, Color, type InstancedMesh, type Material, Matrix4, Quaternion, Vector3 } from 'three';
import type { CityProp, PropDef } from '@gape/shared';
import { MANIFEST } from '../content/manifest';
import { geometryFor } from './propGeometry';
import { noteDrawn, cullState, visibleSlice } from './propCulling';
import { tintFor } from './propTint';
import { POSE_STRIDE, poseState, poses, propsByDef } from '../game/propsRuntime';

const ONE = new Vector3(1, 1, 1);
const pos = new Vector3();
const quat = new Quaternion();
const matrix = new Matrix4();
const tint = new Color();

/** Upload only the first n instances of a buffer (stride numbers each), not the whole archetype's. */
function markUploaded(attr: BufferAttribute, n: number, stride: number): void {
  attr.clearUpdateRanges();
  if (n > 0) attr.addUpdateRange(0, n * stride);
  attr.needsUpdate = true;
}

/**
 * Write the live props in on-screen chunks into the buffer, packed from index 0 (gone and off-screen props
 * are left out, not shrunk), with a tinted archetype's colours in the same order. Only that range is uploaded.
 */
function writeInstances(mesh: InstancedMesh | null, def: PropDef, shown: readonly CityProp[]): void {
  if (!mesh) return;
  for (let i = 0; i < shown.length; i++) {
    const o = shown[i]!.uid * POSE_STRIDE;
    pos.set(poses[o]!, poses[o + 1]!, poses[o + 2]!);
    quat.set(poses[o + 3]!, poses[o + 4]!, poses[o + 5]!, poses[o + 6]!);
    mesh.setMatrixAt(i, matrix.compose(pos, quat, ONE));
    if (def.tints) mesh.setColorAt(i, tint.set(tintFor(def, shown[i]!.variant)!));
  }
  mesh.count = shown.length;
  markUploaded(mesh.instanceMatrix, shown.length, 16);
  if (mesh.instanceColor) markUploaded(mesh.instanceColor, shown.length, 3);
  noteDrawn(def.id, shown.length);
}

/**
 * Write one instance colour per prop, in the same list order as the matrices, for an archetype with tints.
 * Runs once before the first frame: the instancing-colour shader variant is picked when the program first
 * compiles, so the colour buffer must exist by then (the material is flagged for recompilation to be safe).
 */
function writeTints(mesh: InstancedMesh | null, def: PropDef, list: CityProp[]): void {
  if (!mesh || !def.tints) return;
  for (let i = 0; i < list.length; i++) mesh.setColorAt(i, tint.set(tintFor(def, list[i]!.variant)!));
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  (mesh.material as Material).needsUpdate = true;
}

function Archetype({ def }: { def: PropDef }) {
  const ref = useRef<InstancedMesh>(null);
  const seen = useRef({ pose: -1, cull: -1, shown: [] as CityProp[] });
  const geom = useMemo(() => geometryFor(def), [def]);
  useEffect(() => () => geom.dispose(), [geom]); // free GPU buffers on unmount/HMR
  const list = propsByDef.get(def.id) ?? [];
  useLayoutEffect(() => writeTints(ref.current, def, list), [def, list]);
  useFrame(() => {
    const w = seen.current;
    if (w.pose === poseState.version && w.cull === cullState.version) return;
    [w.pose, w.cull] = [poseState.version, cullState.version];
    writeInstances(ref.current, def, visibleSlice(list, w.shown));
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, Math.max(1, list.length)]} frustumCulled={false}>
      <primitive object={geom} attach="geometry" />
      <meshLambertMaterial vertexColors />
    </instancedMesh>
  );
}

export function Props() {
  return (
    <>
      {MANIFEST.props.map((def) => (
        <Archetype key={def.id} def={def} />
      ))}
    </>
  );
}
