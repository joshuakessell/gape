import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { type Document, type Primitive } from '@gltf-transform/core';
import { MeshoptDecoder } from 'meshoptimizer';
import { makeIo } from '../convert.js';
import { readIndex } from '../outputs.js';
import { runConvert } from '../run.js';
import { type Fixture, type GlbOptions, ROW, makeFixture, runOptions, writeList, writeRaw } from './fixtures.js';

async function convertOne(grey: number, nodeOffset?: [number, number, number], nodeScale?: [number, number, number]): Promise<{ fx: Fixture; doc: Document }> {
  return convertWith({ grey, ...(nodeOffset ? { nodeOffset } : {}), ...(nodeScale ? { nodeScale } : {}) });
}

async function convertWith(options: GlbOptions): Promise<{ fx: Fixture; doc: Document }> {
  const fx = await makeFixture();
  await writeRaw(fx, ROW.src, options);
  await writeList(fx, [ROW]);
  await runConvert(runOptions(fx));
  const [entry] = (await readIndex(fx.indexFile)).models;
  await MeshoptDecoder.ready;
  const doc = await makeIo().readBinary(new Uint8Array(await readFile(join(fx.modelsDir, entry!.file))));
  return { fx, doc };
}

function worldPoint(m: ArrayLike<number>, v: number[]): number[] {
  return [0, 1, 2].map((a) => m[a]! * v[0]! + m[a + 4]! * v[1]! + m[a + 8]! * v[2]! + m[a + 12]!);
}

/** World-space min and max of every vertex, applying the node matrix like a loader would. */
function worldBounds(doc: Document): { min: number[]; max: number[] } {
  const points: number[][] = [];
  for (const node of doc.getRoot().listNodes()) {
    const prims: Primitive[] = node.getMesh()?.listPrimitives() ?? [];
    const pos = prims[0]?.getAttribute('POSITION');
    for (let i = 0; i < (pos?.getCount() ?? 0); i++) points.push(worldPoint(node.getWorldMatrix(), pos!.getElement(i, [0, 0, 0])));
  }
  const axis = (a: number): number[] => points.map((p) => p[a]!);
  return { min: [0, 1, 2].map((a) => Math.min(...axis(a))), max: [0, 1, 2].map((a) => Math.max(...axis(a))) };
}

describe('convert (synthetic GLB, no raw files needed)', () => {
  it('meets the budget, uses the required extensions and one WebP texture', async () => {
    const { doc } = await convertOne(128);
    const prim = doc.getRoot().listMeshes()[0]!.listPrimitives()[0]!;
    expect(prim.getIndices()!.getCount() / 3).toBeLessThanOrEqual(300);
    const required = doc.getRoot().listExtensionsUsed().filter((e) => e.isRequired()).map((e) => e.extensionName);
    expect(required).toEqual(expect.arrayContaining(['EXT_meshopt_compression', 'EXT_texture_webp', 'KHR_mesh_quantization']));
    const textures = doc.getRoot().listTextures();
    expect(textures).toHaveLength(1);
    expect(textures[0]!.getMimeType()).toBe('image/webp');
    expect(textures[0]!.getSize()).toEqual([256, 256]);
    expect(prim.getMaterial()!.getNormalTexture()).toBeNull();
    expect(prim.getMaterial()!.getMetallicRoughnessTexture()).toBeNull();
  });

  it('normalises: base at y = 0, centred on x and z, larger extent 1, yaw 90 puts the long axis on x', async () => {
    const { doc } = await convertOne(128);
    const { min, max } = worldBounds(doc);
    const [w, d] = [max[0]! - min[0]!, max[2]! - min[2]!];
    expect(min[1]).toBeCloseTo(0, 3);
    expect((min[0]! + max[0]!) / 2).toBeCloseTo(0, 3);
    expect((min[2]! + max[2]!) / 2).toBeCloseTo(0, 3);
    expect(Math.max(w, d)).toBeCloseTo(1, 3);
    expect(w).toBeGreaterThan(d);
  });

  it('bakes a non-identity node transform', async () => {
    const { doc } = await convertOne(128, [5, 2, -3]);
    const { min, max } = worldBounds(doc);
    expect(min[1]).toBeCloseTo(0, 3);
    expect((min[0]! + max[0]!) / 2).toBeCloseTo(0, 3);
    expect((min[2]! + max[2]!) / 2).toBeCloseTo(0, 3);
  });

  /** Fraction of triangles whose winding agrees with the mean of their vertex normals. */
  function facingFraction(doc: Document): number {
    const prim = doc.getRoot().listMeshes()[0]!.listPrimitives()[0]!;
    const pos = prim.getAttribute('POSITION')!;
    const nor = prim.getAttribute('NORMAL')!;
    const idx = prim.getIndices()!;
    let good = 0;
    const tris = idx.getCount() / 3;
    for (let t = 0; t < tris; t++) {
      const [a, b, c] = [0, 1, 2].map((k) => idx.getScalar(t * 3 + k));
      const p = [a, b, c].map((i) => pos.getElement(i!, [0, 0, 0]));
      const e1 = [0, 1, 2].map((k) => p[1]![k]! - p[0]![k]!);
      const e2 = [0, 1, 2].map((k) => p[2]![k]! - p[0]![k]!);
      const face = [e1[1]! * e2[2]! - e1[2]! * e2[1]!, e1[2]! * e2[0]! - e1[0]! * e2[2]!, e1[0]! * e2[1]! - e1[1]! * e2[0]!];
      const mean = [0, 1, 2].map((k) => [a, b, c].reduce((sum: number, i) => sum + nor.getElement(i!, [0, 0, 0])[k]!, 0));
      if (face[0]! * mean[0]! + face[1]! * mean[1]! + face[2]! * mean[2]! > 0) good += 1;
    }
    return good / tris;
  }

  it('keeps winding consistent with the normals for a mirrored and for a non-uniformly scaled node', async () => {
    const plain = await convertOne(128, undefined, [1, 1, 1]);
    const reference = facingFraction(plain.doc);
    // The synthetic sphere's own winding is whatever it is; the bake must not change how it agrees with its normals.
    const mirrored = await convertOne(128, undefined, [1, 1, -1]);
    expect(Math.abs(facingFraction(mirrored.doc) - reference)).toBeLessThan(0.05);
    const stretched = await convertOne(128, undefined, [3, 1, 0.5]);
    expect(Math.abs(facingFraction(stretched.doc) - reference)).toBeLessThan(0.05);
  });

  it('remaps every extra vertex attribute with the compaction, so counts and values still line up', async () => {
    const { doc } = await convertWith({ extraAttributes: true });
    const prim = doc.getRoot().listMeshes()[0]!.listPrimitives()[0]!;
    const count = prim.getAttribute('POSITION')!.getCount();
    expect(prim.listSemantics()).toEqual(expect.arrayContaining(['COLOR_0', 'NORMAL', 'POSITION', 'TEXCOORD_0']));
    for (const name of prim.listSemantics()) expect(prim.getAttribute(name)!.getCount(), name).toBe(count);
    const uv0 = prim.getAttribute('TEXCOORD_0')!;
    const colour = prim.getAttribute('COLOR_0')!;
    for (let i = 0; i < count; i += 7) {
      const a = uv0.getElement(i, [0, 0]);
      expect(colour.getElement(i, [0, 0, 0, 0])[0]!).toBeCloseTo(a[0]!, 2);
      expect(colour.getElement(i, [0, 0, 0, 0])[1]!).toBeCloseTo(a[1]!, 2);
    }
  });

  it('names the missing attribute instead of failing generically', async () => {
    const fx = await makeFixture();
    await writeRaw(fx, ROW.src, { noNormals: true });
    await writeList(fx, [ROW]);
    await expect(runConvert(runOptions(fx))).rejects.toThrow(/row "blob".*no NORMAL attribute/);
  });

  it('writes an index entry that matches the output file', async () => {
    const { fx } = await convertOne(128);
    const { models } = await readIndex(fx.indexFile);
    expect(models).toHaveLength(1);
    const entry = models[0]!;
    expect([entry.id, entry.archetype, entry.class]).toEqual(['blob', 'thing', 'small']);
    expect(entry.file).toMatch(/^blob\.[0-9a-f]{8}\.glb$/);
    const bytes = await readFile(join(fx.modelsDir, entry.file));
    expect(entry.bytes).toBe(bytes.length);
    expect(entry.tris).toBeLessThanOrEqual(300);
    expect(entry.tris).toBeGreaterThan(0);
  });

  it('gives the same file name for the same input', async () => {
    const a = await convertOne(128);
    const b = await convertOne(128);
    expect((await readIndex(a.fx.indexFile)).models[0]!.file).toBe((await readIndex(b.fx.indexFile)).models[0]!.file);
  });

  it('brightens a dark texture to the floor within the cap and leaves a mid texture alone', async () => {
    const dark = (await readIndex((await convertOne(51)).fx.indexFile)).models[0]!;
    expect(dark.luma).toBeGreaterThanOrEqual(0.3);
    expect(dark.gain).toBeGreaterThan(1);
    expect(dark.gain).toBeLessThanOrEqual(1.6);
    const mid = (await readIndex((await convertOne(128)).fx.indexFile)).models[0]!;
    expect(mid.gain).toBe(1);
  });
});
