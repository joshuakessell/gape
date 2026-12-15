import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fitScale, hullSize } from '@gape/shared';
import {
  BoxGeometry,
  BufferGeometry,
  DoubleSide,
  FrontSide,
  Int16BufferAttribute,
  Int8BufferAttribute,
  LinearMipmapLinearFilter,
  Mesh,
  MeshLambertMaterial,
  SRGBColorSpace,
  Texture,
  Uint16BufferAttribute,
} from 'three';
import { describe, expect, it, vi } from 'vitest';
import { MANIFEST } from '../content/manifest';
import { MODELS, type ModelEntry } from '../content/models';
import { bakeMesh, fitToHull } from '../models/bake';
import { buildModel } from '../models/build';
import { configureModelTexture, modelMaterial } from '../models/material';
import { MODEL_ALBEDO_GAIN } from '../scene/palette';
import { parseGlb } from './glbStub';

const MODELS_DIR = join(__dirname, '..', '..', 'public', 'models');
const EPS = 1e-3;
const defOf = (id: string) => MANIFEST.props.find((p) => p.id === id) ?? MANIFEST.props[0]!;
const entryWith = (patch: Partial<ModelEntry>): ModelEntry => ({ ...(MODELS[0] as ModelEntry), ...patch });

function bounds(g: BufferGeometry) {
  g.computeBoundingBox();
  return g.boundingBox!;
}

describe('bakeMesh', () => {
  it('dequantises, applies the node matrix and keeps Float32 attributes and the index', () => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Int16BufferAttribute([32767, 0, 0, -32767, 0, 0, 0, 32767, 0], 3, true));
    geometry.setAttribute('normal', new Int8BufferAttribute([0, 0, 127, 0, 0, 127, 0, 0, 127], 3, true));
    geometry.setAttribute('uv', new Uint16BufferAttribute([0, 0, 65535, 0, 0, 65535], 2, true));
    geometry.setIndex([0, 1, 2]);
    const mesh = new Mesh(geometry);
    mesh.scale.setScalar(0.5);
    mesh.position.set(0.1, 0, 0);

    const baked = bakeMesh(mesh);
    const pos = baked.getAttribute('position');
    expect(pos.array).toBeInstanceOf(Float32Array);
    expect(baked.getAttribute('normal').array).toBeInstanceOf(Float32Array);
    expect(baked.getAttribute('uv').array).toBeInstanceOf(Float32Array);
    expect(Array.from(pos.array)).toEqual([0.6, 0, 0, -0.4, 0, 0, 0.1, 0.5, 0].map((v) => expect.closeTo(v, 4)));
    expect(baked.getAttribute('uv').getX(1)).toBeCloseTo(1, 4);
    expect(Array.from(baked.index!.array)).toEqual([0, 1, 2]);
  });
});

describe('fitToHull', () => {
  it('fits a contain model inside the car hull with its base on the hull bottom', () => {
    const baked = new BoxGeometry(1, 0.4, 0.5).translate(0, 0.2, 0);
    const box = bounds(fitToHull({ geometry: baked, entry: entryWith({ bbox: [1, 0.4, 0.5], fit: 'contain' }), def: defOf('car') }));
    expect(box.min.x).toBeGreaterThanOrEqual(-1.5 - EPS);
    expect(box.max.x).toBeCloseTo(1.5, 3);
    expect(box.max.y).toBeLessThanOrEqual(0.7 + EPS);
    expect(box.min.y).toBeCloseTo(-0.7, 3);
    expect(Math.max(box.max.z, -box.min.z)).toBeLessThanOrEqual(0.75 + EPS);
  });

  it('matches a height model to the lamp hull height exactly', () => {
    const baked = new BoxGeometry(1, 2, 0.3).translate(0, 1, 0);
    const box = bounds(fitToHull({ geometry: baked, entry: entryWith({ bbox: [1, 2, 0.3], fit: 'height' }), def: defOf('lamp') }));
    expect(box.min.y).toBeCloseTo(-1.6, 3);
    expect(box.max.y).toBeCloseTo(1.6, 3);
  });
});

describe('modelMaterial', () => {
  it('builds the UI-SPEC Lambert recipe', () => {
    const map = configureModelTexture(new Texture());
    for (const doubleSided of [false, true]) {
      const m = modelMaterial(map, { doubleSided });
      expect(m).toBeInstanceOf(MeshLambertMaterial);
      expect([m.color.r, m.color.g, m.color.b]).toEqual([MODEL_ALBEDO_GAIN, MODEL_ALBEDO_GAIN, MODEL_ALBEDO_GAIN]);
      expect(m.map).toBe(map);
      expect([m.vertexColors, m.transparent, m.alphaTest]).toEqual([false, false, 0]);
      expect(m.side).toBe(doubleSided ? DoubleSide : FrontSide);
    }
  });

  it('configures the texture state', () => {
    const t = configureModelTexture(new Texture());
    expect(t.colorSpace).toBe(SRGBColorSpace);
    expect([t.flipY, t.generateMipmaps, t.anisotropy]).toEqual([false, true, 1]);
    expect(t.minFilter).toBe(LinearMipmapLinearFilter);
  });
});

function checkFit(entry: ModelEntry, archetype: string, g: BufferGeometry): void {
  const def = defOf(archetype);
  const hull = hullSize(def);
  const [w, h, d] = entry.bbox;
  const scale = fitScale({ w, h, d }, hull, entry.fit);
  const box = bounds(g);
  const label = `${entry.id} as ${archetype}`;
  expect(box.min.y, label).toBeCloseTo(-hull.h / 2, 2);
  if (entry.fit === 'height') expect(box.max.y, label).toBeCloseTo(hull.h / 2, 2);
  else {
    expect(box.max.y, label).toBeLessThanOrEqual(hull.h / 2 + EPS);
    expect(Math.max(box.max.x, -box.min.x), label).toBeLessThanOrEqual(hull.w / 2 + EPS);
    expect(Math.max(box.max.z, -box.min.z), label).toBeLessThanOrEqual(hull.d / 2 + EPS);
  }
  const pos = g.getAttribute('position');
  let reach = 0;
  for (let i = 0; i < pos.count; i++) reach = Math.max(reach, Math.hypot(pos.getX(i), pos.getZ(i)));
  expect(reach, label).toBeLessThanOrEqual(scale * entry.reach + EPS);
}

describe('every committed model', () => {
  it.each(MODELS.map((m) => [m.id, m] as const))('%s parses, bakes and fits', async (_id, entry) => {
    const gltf = await parseGlb(readFileSync(join(MODELS_DIR, entry.file)));
    const loaded = buildModel(gltf.scene, entry);
    expect(loaded.id).toBe(entry.id);
    expect(loaded.material).toBeInstanceOf(MeshLambertMaterial);
    expect([...loaded.geometries.keys()]).toEqual([entry.archetype, ...entry.alsoFor]);
    for (const [archetype, g] of loaded.geometries) {
      expect(g.getAttribute('position').array).toBeInstanceOf(Float32Array);
      expect(g.getAttribute('normal').array).toBeInstanceOf(Float32Array);
      expect(g.getAttribute('uv').array).toBeInstanceOf(Float32Array);
      expect(g.index!.count / 3, entry.id).toBe(entry.tris);
      checkFit(entry, archetype, g);
    }
  }, 30_000);

  it('gives medium-tree a tree and a bigtree geometry and disposes only its intermediate geometry', async () => {
    const entry = MODELS.find((m) => m.id === 'medium-tree')!;
    const gltf = await parseGlb(readFileSync(join(MODELS_DIR, entry.file)));
    const spy = vi.spyOn(BufferGeometry.prototype, 'dispose');
    const loaded = buildModel(gltf.scene, entry);
    const disposedOnes = spy.mock.contexts as unknown[];
    spy.mockRestore();
    expect(loaded.geometries.size).toBe(2);
    expect(disposedOnes).toHaveLength(1);
    for (const g of loaded.geometries.values()) expect(disposedOnes).not.toContain(g);
  });
});
