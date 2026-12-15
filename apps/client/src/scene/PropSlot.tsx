import { useFrame } from '@react-three/fiber';
import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import type { InstancedMesh } from 'three';
import type { CityProp } from '@gape/shared';
import { type ReadyView, readyModel, subscribeModels } from '../models/store';
import type { Slot } from '../models/slots';
import { cullState, visibleSlice } from './propCulling';
import { poseState } from '../game/propsRuntime';
import { writeInstances, writeTints } from './instances';
import { geometryFor } from './propGeometry';

/** Rewrite the slot's instance buffers whenever poses or the visible chunks changed (and on the mesh's first frame). */
function useInstanceWriter(ref: RefObject<InstancedMesh | null>, slot: Slot): void {
  const seen = useRef({ pose: -1, cull: -1, shown: [] as CityProp[] });
  useFrame(() => {
    const w = seen.current;
    if (w.pose === poseState.version && w.cull === cullState.version) return;
    [w.pose, w.cull] = [poseState.version, cullState.version];
    writeInstances(ref.current, slot, visibleSlice(slot.props, w.shown));
  });
}

/** The slot's model once it is ready, else null (the primitive stands in). A stable snapshot, so no extra renders. */
function useReady(slot: Slot): ReadyView | null {
  return useSyncExternalStore(subscribeModels, () => readyModel(slot.def.id, slot.modelId));
}

/** The real model: shared geometry and material owned by the store, attached as primitives and never disposed here. */
function ModelMesh({ slot, view }: { slot: Slot; view: ReadyView }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    if (ref.current) ref.current.count = 0; // never draw unwritten instances before the first write
  }, []);
  useInstanceWriter(ref, slot);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, Math.max(1, slot.props.length)]} frustumCulled={false}>
      <primitive object={view.geometry} attach="geometry" />
      <primitive object={view.material} attach="material" />
    </instancedMesh>
  );
}

/** The archetype's primitive: this component owns and frees its geometry, and tints per prop. */
function PrimitiveMesh({ slot }: { slot: Slot }) {
  const ref = useRef<InstancedMesh>(null);
  const geom = useMemo(() => geometryFor(slot.def), [slot.def]);
  useEffect(() => () => geom.dispose(), [geom]); // free GPU buffers on unmount/HMR
  useLayoutEffect(() => {
    writeTints(ref.current, slot);
    if (ref.current) ref.current.count = 0;
  }, [slot]);
  useInstanceWriter(ref, slot);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, Math.max(1, slot.props.length)]} frustumCulled={false}>
      <primitive object={geom} attach="geometry" />
      <meshLambertMaterial vertexColors />
    </instancedMesh>
  );
}

export function PropSlot({ slot }: { slot: Slot }) {
  const view = useReady(slot);
  return view ? <ModelMesh key="model" slot={slot} view={view} /> : <PrimitiveMesh key="primitive" slot={slot} />;
}
