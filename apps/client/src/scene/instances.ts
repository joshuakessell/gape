import { type BufferAttribute, Color, type InstancedMesh, type Material, Matrix4, Quaternion, Vector3 } from 'three';
import type { CityProp } from '@gape/shared';
import type { Slot } from '../models/slots';
import { POSE_STRIDE, poses } from '../game/propsRuntime';
import { noteDrawn } from './propCulling';
import { tintFor } from './propTint';

const ONE = new Vector3(1, 1, 1);
const pos = new Vector3();
const quat = new Quaternion();
const matrix = new Matrix4();
const tint = new Color();

/** Upload only the first n instances of a buffer (stride numbers each), not the whole slot's. */
export function markUploaded(attr: BufferAttribute, n: number, stride: number): void {
  attr.clearUpdateRanges();
  if (n > 0) attr.addUpdateRange(0, n * stride);
  attr.needsUpdate = true;
}

/**
 * Write the live props in on-screen chunks into the buffer, packed from index 0 (gone and off-screen props
 * are left out, not shrunk). Instance colours are written only when the mesh already has a colour buffer,
 * which only a tinted primitive gets, so a model mesh never takes a tint. Only that range is uploaded.
 */
export function writeInstances(mesh: InstancedMesh | null, slot: Slot, shown: readonly CityProp[]): void {
  if (!mesh) return;
  const tinted = mesh.instanceColor !== null && slot.def.tints !== undefined;
  for (let i = 0; i < shown.length; i++) {
    const o = shown[i]!.uid * POSE_STRIDE;
    pos.set(poses[o]!, poses[o + 1]!, poses[o + 2]!);
    quat.set(poses[o + 3]!, poses[o + 4]!, poses[o + 5]!, poses[o + 6]!);
    mesh.setMatrixAt(i, matrix.compose(pos, quat, ONE));
    if (tinted) mesh.setColorAt(i, tint.set(tintFor(slot.def, shown[i]!.variant)!));
  }
  mesh.count = shown.length;
  markUploaded(mesh.instanceMatrix, shown.length, 16);
  if (mesh.instanceColor) markUploaded(mesh.instanceColor, shown.length, 3);
  noteDrawn(slot.key, shown.length);
}

/**
 * Write one instance colour per prop, in the same list order as the matrices, for a primitive of an archetype
 * with tints. Runs once before the first frame: the instancing-colour shader variant is picked when the program
 * first compiles, so the colour buffer must exist by then (the material is flagged for recompilation to be safe).
 */
export function writeTints(mesh: InstancedMesh | null, slot: Slot): void {
  if (!mesh || !slot.def.tints) return;
  for (let i = 0; i < slot.props.length; i++) mesh.setColorAt(i, tint.set(tintFor(slot.def, slot.props[i]!.variant)!));
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  (mesh.material as Material).needsUpdate = true;
}
