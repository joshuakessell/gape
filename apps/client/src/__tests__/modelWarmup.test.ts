import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DoubleSide, FrontSide, InstancedMesh, MeshLambertMaterial, SRGBColorSpace, Texture } from 'three';
import { describe, expect, it } from 'vitest';
import { MODELS } from '../content/models';
import { buildModel } from '../models/build';
import { modelMaterial } from '../models/material';
import { SLOTS } from '../models/slots';
import { markWarmedUp, warmupDone, warmupMeshes } from '../models/warmup';
import { writeInstances } from '../scene/instances';
import { parseGlb } from './glbStub';

const MODELS_DIR = join(__dirname, '..', '..', 'public', 'models');
const lambert = (m: InstancedMesh): MeshLambertMaterial => m.material as MeshLambertMaterial;

/** The parameters three keys a shader program by, for a model-recipe material. */
function programKey(material: MeshLambertMaterial) {
  const map = material.map;
  return {
    type: material.type,
    hasMap: map !== null,
    colorSpace: map?.colorSpace,
    vertexColors: material.vertexColors,
    transparent: material.transparent,
    alphaTest: material.alphaTest,
    side: material.side,
    color: material.color.getHex(),
  };
}

const warmFor = (side: number): InstancedMesh | undefined => warmupMeshes().find((m) => lambert(m).side === side);

describe('warmupMeshes', () => {
  it('builds one hidden zero-count textured instanced mesh per distinct doubleSided value, once', () => {
    const meshes = warmupMeshes();
    expect(meshes).toHaveLength(new Set(MODELS.map((m) => m.doubleSided)).size);
    expect(warmupMeshes()).toBe(meshes);
    for (const mesh of meshes) {
      expect(mesh.isInstancedMesh).toBe(true);
      expect(mesh.count).toBe(0);
      expect(mesh.visible).toBe(false);
      expect(mesh.frustumCulled).toBe(false);
      expect(mesh.instanceColor).toBeNull();
      expect(lambert(mesh)).toBeInstanceOf(MeshLambertMaterial);
      const map = lambert(mesh).map!;
      const image = map.image as { width: number; height: number };
      expect([image.width, image.height]).toEqual([1, 1]);
      expect(map.colorSpace).toBe(SRGBColorSpace);
    }
  });

  it('matches the model recipe for the side value the index uses', () => {
    for (const doubleSided of new Set(MODELS.map((m) => m.doubleSided))) {
      const real = modelMaterial(new Texture(), { doubleSided });
      const warm = warmFor(doubleSided ? DoubleSide : FrontSide);
      expect(warm, `doubleSided ${doubleSided}`).toBeDefined();
      expect(programKey(lambert(warm!))).toEqual({ ...programKey(real), colorSpace: SRGBColorSpace });
    }
  });

  it('reports not warmed until marked', () => {
    expect(warmupDone()).toBe(false);
    markWarmedUp();
    expect(warmupDone()).toBe(true);
  });
});

describe('program parity with every committed model', () => {
  it.each(MODELS.map((m) => [m.id, m] as const))('%s uses a warmed program and takes no instance colour', async (_id, entry) => {
    const gltf = await parseGlb(readFileSync(join(MODELS_DIR, entry.file)));
    const loaded = buildModel(gltf.scene, entry);
    const material = loaded.material as MeshLambertMaterial;
    const warm = warmFor(material.side);
    expect(warm, 'a warm-up mesh with the same side').toBeDefined();
    expect(programKey(material)).toEqual(programKey(lambert(warm!)));
    const slot = SLOTS.find((s) => s.modelId === entry.id)!;
    const geometry = loaded.geometries.get(slot.def.id)!;
    expect(geometry.getAttribute('color')).toBeUndefined();
    const mesh = new InstancedMesh(geometry, material, Math.max(1, slot.props.length));
    writeInstances(mesh, slot, slot.props.slice(0, 3));
    expect(mesh.instanceColor).toBeNull();
  }, 30_000);
});
