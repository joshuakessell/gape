import { describe, expect, it } from 'vitest';
import { holeFragmentShader } from '../scene/holeShader';

// Every smoothstep call in the fragment shader, as [edge0, edge1] source text.
function smoothstepEdges(): [string, string][] {
  const calls = [...holeFragmentShader.matchAll(/smoothstep\(([^,]+),([^,]+),/g)];
  return calls.map((m) => [m[1]!.trim(), m[2]!.trim()]);
}

describe('hole fragment shader', () => {
  it('never calls smoothstep with a literal 0.0 as the upper edge (undefined in GLSL)', () => {
    expect(smoothstepEdges().length).toBeGreaterThan(0);
    for (const [, edge1] of smoothstepEdges()) expect(edge1).not.toBe('0.0');
  });

  it('builds the rim as an inverted rising ramp', () => {
    expect(holeFragmentShader).toContain('1.0 - smoothstep(0.0, 0.35 * (1.0 + 1.5 * uPulse), abs(d - r))');
  });
});
