import type { Primitive } from '@gltf-transform/core';
import { compactVertices, type Stream } from './geometry.js';
import { simplifyToBudget } from './simplify.js';

/** Attributes the simplifier needs: positions to measure, normals and UVs to keep shading and texture. */
const REQUIRED = ['POSITION', 'NORMAL', 'TEXCOORD_0'] as const;

export function floats(prim: Primitive, name: string): Float32Array {
  const array = prim.getAttribute(name)?.getArray();
  if (!(array instanceof Float32Array)) throw new Error(`primitive ${name} must be 32-bit float`);
  return array;
}

function requireAttributes(prim: Primitive): void {
  const have = prim.listSemantics();
  for (const name of REQUIRED) if (!have.includes(name)) throw new Error(`primitive has no ${name} attribute`);
  if (prim.listTargets().length > 0) throw new Error('primitive has morph targets, which the pipeline does not support');
}

function streamsOf(prim: Primitive, names: readonly string[]): Stream[] {
  return names.map((name) => {
    const accessor = prim.getAttribute(name)!;
    return { data: accessor.getArray()!, size: accessor.getElementSize() };
  });
}

/**
 * Simplify to the triangle target, then drop the vertices no triangle uses. Every vertex attribute
 * (colours, a second UV set, tangents, ...) is compacted with the same numbering, so none is left
 * with the old vertex count.
 */
export async function simplifyStage(prim: Primitive, targetTris: number): Promise<number> {
  const indices = prim.getIndices();
  if (!indices) throw new Error('primitive has no indices after weld');
  requireAttributes(prim);
  const names = prim.listSemantics();
  const streams = streamsOf(prim, names);
  const result = await simplifyToBudget(
    {
      indices: new Uint32Array(indices.getArray() ?? []),
      positions: floats(prim, 'POSITION'),
      normals: floats(prim, 'NORMAL'),
      uvs: floats(prim, 'TEXCOORD_0'),
    },
    targetTris,
  );
  // Unused vertices must go now, or they would skew the bounds the bake stage measures.
  const packed = compactVertices(result.indices, streams);
  indices.setArray(packed.indices);
  names.forEach((name, i) => prim.getAttribute(name)?.setArray(packed.streams[i]!));
  return result.error;
}
