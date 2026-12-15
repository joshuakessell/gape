import { MeshoptSimplifier } from 'meshoptimizer';
import { SIMPLIFY_WEIGHTS } from './budgets.js';

export interface SimplifyInput {
  indices: Uint32Array;
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
}

export interface SimplifyResult {
  indices: Uint32Array;
  error: number;
}

/** One interleaved [nx, ny, nz, u, v] record per vertex, so seams are weighed by the simplifier. */
function interleave({ normals, uvs }: SimplifyInput): Float32Array {
  const count = normals.length / 3;
  const out = new Float32Array(count * 5);
  for (let i = 0; i < count; i++) {
    out.set(normals.subarray(i * 3, i * 3 + 3), i * 5);
    out.set(uvs.subarray(i * 2, i * 2 + 2), i * 5 + 3);
  }
  return out;
}

/**
 * Attribute-aware simplification down to `targetTris` triangles. Only the Permissive flag is
 * used: the flag that removes small disconnected parts makes the meshopt encoder assert
 * (RESEARCH Pitfall 1). A mesh already at or below the target is returned unchanged.
 */
export async function simplifyToBudget(input: SimplifyInput, targetTris: number): Promise<SimplifyResult> {
  if (input.indices.length / 3 <= targetTris) return { indices: input.indices, error: 0 };
  await MeshoptSimplifier.ready;
  const [indices, error] = MeshoptSimplifier.simplifyWithAttributes(
    input.indices,
    input.positions,
    3,
    interleave(input),
    5,
    [...SIMPLIFY_WEIGHTS],
    null,
    targetTris * 3,
    1.0,
    ['Permissive'],
  );
  return { indices, error };
}
