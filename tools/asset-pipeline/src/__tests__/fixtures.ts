import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';
import type { AssetRow } from '../assetList.js';
import type { RunOptions } from '../run.js';

export interface Fixture {
  root: string;
  srcDir: string;
  modelsDir: string;
  listFile: string;
  indexFile: string;
}

export interface GlbOptions {
  /** Grey level 0..255 of the base colour texture; luma is roughly this over 255. */
  grey?: number;
  /** Translation of the mesh node, to prove the node matrix is baked. */
  nodeOffset?: [number, number, number];
  /** Scale of the mesh node: non-uniform to test normals, negative to test mirroring. */
  nodeScale?: [number, number, number];
  /** Add COLOR_0 (r = u, g = v) and TEXCOORD_1 (= uv) so compaction must remap them too. */
  extraAttributes?: boolean;
  /** Leave out the NORMAL attribute. */
  noNormals?: boolean;
}

const LON = 40;
const LAT = 26;

function vertex(i: number, j: number): { p: number[]; n: number[]; uv: number[] } {
  const theta = (i / LAT) * Math.PI;
  const phi = (j / LON) * 2 * Math.PI;
  const n = [Math.sin(theta) * Math.cos(phi), Math.cos(theta), Math.sin(theta) * Math.sin(phi)];
  return { p: [n[0]!, n[1]! + 1.3, n[2]! * 2], n, uv: [j / LON, i / LAT] };
}

function quad(i: number, j: number): number[] {
  const a = i * (LON + 1) + j;
  const ring = LON + 1;
  return [...(i > 0 ? [a, a + ring, a + 1] : []), ...(i < LAT - 1 ? [a + 1, a + ring, a + ring + 1] : [])];
}

/** A UV sphere of 2,000 triangles, stretched 2:1 along z, base lifted to y = 0.3. */
function sphere(): { positions: Float32Array; normals: Float32Array; uvs: Float32Array; indices: Uint32Array } {
  const grid = Array.from({ length: (LAT + 1) * (LON + 1) }, (_, k) => vertex(Math.floor(k / (LON + 1)), k % (LON + 1)));
  const cells = Array.from({ length: LAT * LON }, (_, k) => quad(Math.floor(k / LON), k % LON));
  return {
    positions: new Float32Array(grid.flatMap((v) => v.p)),
    normals: new Float32Array(grid.flatMap((v) => v.n)),
    uvs: new Float32Array(grid.flatMap((v) => v.uv)),
    indices: new Uint32Array(cells.flat()),
  };
}

async function checker(grey: number): Promise<Uint8Array> {
  const raw = Buffer.alloc(64 * 64 * 3);
  for (let p = 0; p < 64 * 64; p++) {
    const v = ((p % 64) + Math.floor(p / 64)) % 2 === 0 ? grey - 20 : grey + 20;
    raw.fill(Math.max(0, Math.min(255, v)), p * 3, p * 3 + 3);
  }
  return sharp(raw, { raw: { width: 64, height: 64, channels: 3 } }).png().toBuffer();
}

/** Build the synthetic raw model: one mesh, one primitive, colour + dummy normal + metallic-roughness maps. */
export async function buildGlb(options: GlbOptions = {}): Promise<Uint8Array> {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const png = await checker(options.grey ?? 128);
  const texture = (name: string): ReturnType<Document['createTexture']> =>
    doc.createTexture(name).setImage(png).setMimeType('image/png');
  const material = doc
    .createMaterial('m')
    .setBaseColorTexture(texture('base'))
    .setNormalTexture(texture('normal'))
    .setMetallicRoughnessTexture(texture('mr'));
  const s = sphere();
  const accessor = (type: 'VEC4' | 'VEC3' | 'VEC2' | 'SCALAR', array: Float32Array | Uint32Array): ReturnType<Document['createAccessor']> =>
    doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const prim = doc
    .createPrimitive()
    .setAttribute('POSITION', accessor('VEC3', s.positions))
    .setAttribute('TEXCOORD_0', accessor('VEC2', s.uvs))
    .setIndices(accessor('SCALAR', s.indices))
    .setMaterial(material);
  if (!options.noNormals) prim.setAttribute('NORMAL', accessor('VEC3', s.normals));
  if (options.extraAttributes) {
    const colours = Float32Array.from({ length: s.uvs.length * 2 }, (_, k) => (k % 4 === 3 ? 1 : k % 4 === 2 ? 0 : s.uvs[Math.floor(k / 4) * 2 + (k % 4)]!));
    prim.setAttribute('COLOR_0', accessor('VEC4', colours)).setAttribute('TEXCOORD_1', accessor('VEC2', s.uvs));
  }
  const node = doc.createNode('mesh').setMesh(doc.createMesh().addPrimitive(prim)).setTranslation(options.nodeOffset ?? [0, 0, 0]).setScale(options.nodeScale ?? [1, 1, 1]);
  doc.createScene().addChild(doc.createNode('root').addChild(node));
  return new NodeIO().writeBinary(doc);
}

export const ROW: AssetRow = { id: 'blob', src: 'blob.glb', archetype: 'thing', class: 'small', yaw: 90 };

export async function makeFixture(): Promise<Fixture> {
  const root = await mkdtemp(join(tmpdir(), 'gape-pipeline-'));
  return {
    root,
    srcDir: join(root, 'raw'),
    modelsDir: join(root, 'models'),
    listFile: join(root, 'assets.json'),
    indexFile: join(root, 'index.json'),
  };
}

export async function writeRaw(fx: Fixture, name: string, options: GlbOptions = {}): Promise<void> {
  const { mkdir } = await import('node:fs/promises');
  await mkdir(fx.srcDir, { recursive: true });
  await writeFile(join(fx.srcDir, name), await buildGlb(options));
}

export async function writeList(fx: Fixture, rows: readonly AssetRow[]): Promise<void> {
  await writeFile(fx.listFile, JSON.stringify({ version: 1, assets: rows }));
}

export function runOptions(fx: Fixture, extra: Partial<RunOptions> = {}): RunOptions {
  return { listFile: fx.listFile, srcDir: fx.srcDir, modelsDir: fx.modelsDir, indexFile: fx.indexFile, ...extra };
}
