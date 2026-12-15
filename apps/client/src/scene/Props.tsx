import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { type InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import type { PlacedProp, PropDef } from '@gape/shared';
import { MANIFEST } from '../content/manifest';
import { geometryFor } from './propGeometry';
import { POSE_STRIDE, poseState, poses, propPhases, propsByDef } from '../game/propsRuntime';

const HIDDEN = new Vector3(0.0001, 0.0001, 0.0001);
const ONE = new Vector3(1, 1, 1);
const pos = new Vector3();
const quat = new Quaternion();
const matrix = new Matrix4();

function writeInstances(mesh: InstancedMesh | null, list: PlacedProp[]): void {
  if (!mesh) return;
  for (let i = 0; i < list.length; i++) {
    const o = list[i]!.uid * POSE_STRIDE;
    pos.set(poses[o]!, poses[o + 1]!, poses[o + 2]!);
    quat.set(poses[o + 3]!, poses[o + 4]!, poses[o + 5]!, poses[o + 6]!);
    const gone = propPhases.get(list[i]!.uid) === 'gone';
    mesh.setMatrixAt(i, matrix.compose(pos, quat, gone ? HIDDEN : ONE));
  }
  mesh.count = list.length;
  mesh.instanceMatrix.needsUpdate = true;
}

function Archetype({ def }: { def: PropDef }) {
  const ref = useRef<InstancedMesh>(null);
  const written = useRef(-1);
  const geom = useMemo(() => geometryFor(def), [def]);
  useEffect(() => () => geom.dispose(), [geom]); // free GPU buffers on unmount/HMR
  const list = propsByDef.get(def.id) ?? [];
  useFrame(() => {
    if (written.current === poseState.version) return;
    written.current = poseState.version;
    writeInstances(ref.current, list);
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, Math.max(1, def.maxInstances)]} frustumCulled={false}>
      <primitive object={geom} attach="geometry" />
      <meshLambertMaterial color={def.color} />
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
