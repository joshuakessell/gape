import { describe, expect, it } from 'vitest';
import { Color } from 'three';
import { MAX_HOLES } from '@gape/shared';
import { HOLE_COLOR, RIM_COLOR, holeFragmentShader, makeHoleUniforms } from '../scene/holeShader';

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
    expect(holeFragmentShader).toContain(
      '1.0 - smoothstep(0.0, 0.35 * (1.0 + 1.5 * h.w * uRimWiden), abs(d - r))',
    );
  });

  it('declares the hole arrays at MAX_HOLES with an int count, and loops with a break at the count', () => {
    expect(holeFragmentShader).toContain(`uniform vec4 uHoles[${MAX_HOLES}];`);
    expect(holeFragmentShader).toContain(`uniform vec3 uHoleRims[${MAX_HOLES}];`);
    expect(holeFragmentShader).toContain('uniform int uHoleCount;');
    expect(holeFragmentShader).toContain(`i < ${MAX_HOLES}`);
    expect(holeFragmentShader).toContain('if (i >= uHoleCount) break;');
    expect(holeFragmentShader).not.toContain('uHoleCenter');
  });

  it('keeps the rim, pulse and outline maths inside the per-hole function', () => {
    const fn = holeFragmentShader.slice(holeFragmentShader.indexOf('vec3 paintHole'), holeFragmentShader.indexOf('void main'));
    for (const part of ['float rim =', 'float outline =', 'rimColor']) expect(fn).toContain(part);
  });

  it('ends with the tone mapping then the colour space include', () => {
    const tone = holeFragmentShader.indexOf('#include <tonemapping_fragment>');
    const space = holeFragmentShader.indexOf('#include <colorspace_fragment>');
    expect(tone).toBeGreaterThan(holeFragmentShader.indexOf('gl_FragColor'));
    expect(space).toBeGreaterThan(tone);
  });

  it('seeds the first rim slot with the shared rim colour, so the lip mesh can match it', () => {
    expect(makeHoleUniforms().uHoleRims.value[0]?.equals(new Color(RIM_COLOR))).toBe(true);
  });

  it('widens the rim band by default and holds it fixed under reduced motion', () => {
    expect(makeHoleUniforms().uRimWiden.value).toBe(1);
    expect(makeHoleUniforms(true).uRimWiden.value).toBe(0);
  });

  it('still lets the pulse brighten the rim colour under reduced motion', () => {
    expect(holeFragmentShader).toContain('mix(rimBase, vec3(1.0), 0.5 * h.w)');
  });

  it('draws a dark outline just outside the rim band, never inside the opening', () => {
    expect(holeFragmentShader).toContain('float outline =');
    expect(holeFragmentShader).toMatch(/outline = .*step\(r, d\)/);
    expect(holeFragmentShader).toMatch(/mix\(\w+, uHoleColor, outline \* 0\.95\)/);
  });

  it('draws the outline at least 0.1 world units thick at full strength, so it shows on a phone', () => {
    const literal = smoothstepEdges().map(([a, b]) => [Number(a), Number(b)] as const).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b > 0);
    expect(literal.length).toBe(1); // the outline is the only smoothstep with two numeric edges
    const [full, fade] = literal[0]!;
    expect(fade).toBeGreaterThanOrEqual(0.15);
    expect(full).toBeGreaterThanOrEqual(0.05);
  });

  it('keeps the outline edges in order, and every literal smoothstep pair ascending', () => {
    for (const [edge0, edge1] of smoothstepEdges()) {
      const [a, b] = [Number(edge0), Number(edge1)];
      if (Number.isFinite(a) && Number.isFinite(b)) expect(a).toBeLessThan(b);
    }
  });

  it('seeds the hole colour uniform from the exported HOLE_COLOR', () => {
    expect(makeHoleUniforms().uHoleColor.value.equals(new Color(HOLE_COLOR))).toBe(true);
    expect(HOLE_COLOR).toBe('#11161f');
  });
});
