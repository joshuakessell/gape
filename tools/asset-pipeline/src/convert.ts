import { readFile } from 'node:fs/promises';
import { type Document, Logger, type Node as GltfNode, NodeIO, type Primitive } from '@gltf-transform/core';
import { EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import type { AssetRow } from './assetList.js';
import { CLASS_BUDGETS, PIPELINE_VERSION } from './budgets.js';
import { applyMatrix, compactVertices, determinant3, flipWinding, normalise, type Normalised, rotateYaw } from './geometry.js';
import { type ModelEntry, contentName, rowSha, sha256 } from './outputs.js';
import { insideDir } from './paths.js';
import { simplifyToBudget } from './simplify.js';
import { processTexture, type TextureResult } from './texture.js';

export interface ConvertInput {
  row: AssetRow;
  srcDir: string;
}

export interface ConvertResult {
  bytes: Uint8Array;
  entry: ModelEntry;
}

export function makeIo(): NodeIO {
  return new NodeIO()
    .setLogger(new Logger(Logger.Verbosity.WARN))
    .registerExtensions([KHRMeshQuantization, EXTMeshoptCompression, EXTTextureWebP])
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
}

function singlePrimitive(doc: Document, id: string): Primitive {
  const meshes = doc.getRoot().listMeshes();
  const prims = meshes.flatMap((m) => m.listPrimitives());
  const prim = prims[0];
  if (meshes.length !== 1 || prims.length !== 1 || !prim) {
    throw new Error(`${id}: expected exactly one mesh with one primitive, found ${meshes.length} meshes and ${prims.length} primitives`);
  }
  if (!prim.getMaterial()?.getBaseColorTexture()) throw new Error(`${id}: the material has no base colour texture`);
  return prim;
}

/** Drop metallic-roughness, normal, occlusion and emissive maps; the toon-lit material uses only colour. */
function stripNonColour(doc: Document): void {
  for (const mat of doc.getRoot().listMaterials()) {
    mat.setMetallicRoughnessTexture(null).setNormalTexture(null).setOcclusionTexture(null).setEmissiveTexture(null);
  }
}

function floats(prim: Primitive, name: string): Float32Array {
  const array = prim.getAttribute(name)?.getArray();
  if (!(array instanceof Float32Array)) throw new Error(`primitive ${name} must be 32-bit float`);
  return array;
}

async function simplifyStage(prim: Primitive, targetTris: number): Promise<number> {
  const indices = prim.getIndices();
  if (!indices) throw new Error('primitive has no indices after weld');
  const streams = [
    { data: floats(prim, 'POSITION'), size: 3 },
    { data: floats(prim, 'NORMAL'), size: 3 },
    { data: floats(prim, 'TEXCOORD_0'), size: 2 },
  ];
  const result = await simplifyToBudget(
    { indices: new Uint32Array(indices.getArray() ?? []), positions: streams[0]!.data, normals: streams[1]!.data, uvs: streams[2]!.data },
    targetTris,
  );
  // Unused vertices must go now, or they would skew the bounds the bake stage measures.
  const packed = compactVertices(result.indices, streams);
  indices.setArray(packed.indices);
  ['POSITION', 'NORMAL', 'TEXCOORD_0'].forEach((name, i) => prim.getAttribute(name)?.setArray(packed.streams[i]!));
  return result.error;
}

function meshNode(prim: Primitive): GltfNode | undefined {
  const mesh = prim.listParents().find((p) => p.propertyType === 'Mesh');
  return mesh?.listParents().find((p) => p.propertyType === 'Node') as GltfNode | undefined;
}

function resetTransforms(prim: Primitive): void {
  let node = meshNode(prim);
  while (node) {
    node.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
    node = node.getParentNode() ?? undefined;
  }
}

const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/** A mirroring node matrix reverses every triangle; reverse them back so front faces stay front. */
function restoreWinding(prim: Primitive, matrix: ArrayLike<number>): void {
  const indices = prim.getIndices();
  if (indices && determinant3(matrix) < 0) indices.setArray(flipWinding(new Uint32Array(indices.getArray() ?? [])));
}

/** Bake the node matrix and yaw into the vertices, then normalise to a unit footprint. */
function bakeStage(prim: Primitive, row: AssetRow): Normalised {
  const matrix = meshNode(prim)?.getWorldMatrix() ?? IDENTITY;
  const moved = applyMatrix(floats(prim, 'POSITION'), matrix, 'point');
  const baked = normalise(rotateYaw(moved, row.yaw), row.anchor ?? 'bbox');
  const normals = rotateYaw(applyMatrix(floats(prim, 'NORMAL'), matrix, 'normal'), row.yaw);
  prim.getAttribute('POSITION')?.setArray(baked.positions);
  prim.getAttribute('NORMAL')?.setArray(normals);
  restoreWinding(prim, matrix);
  resetTransforms(prim);
  return baked;
}

async function textureStage(doc: Document, prim: Primitive, row: AssetRow): Promise<TextureResult & { size: number }> {
  const texture = prim.getMaterial()?.getBaseColorTexture();
  const image = texture?.getImage();
  if (!texture || !image) throw new Error(`${row.id}: the base colour texture has no image data`);
  const size = row.tex ?? CLASS_BUDGETS[row.class].tex;
  const result = await processTexture({ png: image, size, lumaException: row.lumaException, saturation: row.saturation });
  texture.setImage(result.webp).setMimeType('image/webp').setURI('basecolor.webp');
  doc.createExtension(EXTTextureWebP).setRequired(true);
  return { ...result, size };
}

async function compressStage(doc: Document): Promise<void> {
  await MeshoptEncoder.ready;
  await doc.transform(prune(), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
}

interface Stats {
  prim: Primitive;
  srcSha: string;
  baked: Normalised;
  simplifyError: number;
  texture: TextureResult & { size: number };
}

function rowFields(row: AssetRow): Pick<ModelEntry, 'id' | 'archetype' | 'alsoFor' | 'class' | 'yaw' | 'fit' | 'anchor' | 'doubleSided' | 'lumaException' | 'rowSha'> {
  return {
    id: row.id,
    archetype: row.archetype,
    alsoFor: row.alsoFor ?? [],
    class: row.class,
    yaw: row.yaw,
    fit: row.fit ?? 'contain',
    anchor: row.anchor ?? 'bbox',
    doubleSided: row.doubleSided ?? false,
    lumaException: row.lumaException ?? null,
    rowSha: rowSha(row),
  };
}

function buildEntry(row: AssetRow, out: Uint8Array, stats: Stats): ModelEntry {
  const { prim, texture, baked } = stats;
  return {
    ...rowFields(row),
    file: contentName(row.id, out),
    bytes: out.length,
    tris: (prim.getIndices()?.getCount() ?? 0) / 3,
    verts: prim.getAttribute('POSITION')?.getCount() ?? 0,
    tex: texture.size,
    bbox: baked.bbox,
    reach: baked.reach,
    simplifyError: stats.simplifyError,
    luma: texture.luma,
    gain: texture.gain,
    color: texture.color,
    srcSha: stats.srcSha,
    pipeline: PIPELINE_VERSION,
  };
}

/** Read a row's raw file from the source directory, with an error that names the row. */
export async function readRaw(row: AssetRow, srcDir: string): Promise<Uint8Array> {
  try {
    return await readFile(insideDir(srcDir, row.src));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') throw new Error(`row "${row.id}": raw file ${row.src} not found in ${srcDir}`);
    throw err;
  }
}

/** Convert one raw GLB into one compressed, normalised web asset and its index entry. */
export async function convertModel({ row, srcDir }: ConvertInput): Promise<ConvertResult> {
  const io = makeIo();
  const raw = new Uint8Array(await readRaw(row, srcDir));
  const doc = await io.readBinary(raw);
  singlePrimitive(doc, row.id);
  stripNonColour(doc);
  await doc.transform(weld());
  const prim = singlePrimitive(doc, row.id);
  const simplifyError = await simplifyStage(prim, row.tris ?? CLASS_BUDGETS[row.class].tris);
  const baked = bakeStage(prim, row);
  const texture = await textureStage(doc, prim, row);
  await compressStage(doc);
  const bytes = await io.writeBinary(doc);
  const stats = { prim: singlePrimitive(doc, row.id), srcSha: sha256(raw), baked, simplifyError, texture };
  return { bytes, entry: buildEntry(row, bytes, stats) };
}
