import { MAX_HOLES } from '@gape/shared';
import { Color, type IUniform, Vector4 } from 'three';
import type { HoleDraw } from './holeList';

// The city ground with every hole drawn as a shader cutout (up to MAX_HOLES, smallest first so a bigger hole
// wins any overlap): a dark radial interior and a bright rim ring over per-vertex zone colours. This is purely visual —
// the real swallow math lives in @gape/shared. No CSG / boolean geo.

/** The rim colour, shared by the ground shader's rim ring and the raised lip mesh. */
export const RIM_COLOR = '#e7d9a8';

/** The hole interior colour; the same dark colour outlines the rim so it reads on light zones. */
export const HOLE_COLOR = '#11161f';

export const holeVertexShader = /* glsl */ `
  attribute vec3 aColor;
  varying vec2 vWorldXZ;
  varying vec3 vColor;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldXZ = wp.xz;
    vColor = aColor;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const holeFragmentShader = /* glsl */ `
  uniform vec4 uHoles[${MAX_HOLES}];
  uniform vec3 uHoleRims[${MAX_HOLES}];
  uniform int uHoleCount;
  uniform vec3 uHoleColor;
  uniform float uRimWiden;
  varying vec2 vWorldXZ;
  varying vec3 vColor;

  // Paint one hole (x, z, radius, pulse) over the colour so far.
  vec3 paintHole(vec3 ground, vec4 h, vec3 rimBase) {
    float d = distance(vWorldXZ, h.xy);
    float r = max(h.z, 0.0001);
    vec3 hole = mix(vec3(0.0), uHoleColor, smoothstep(0.0, r, d));
    // A stage-up pulse brightens the rim toward white and, unless uRimWiden is 0 (reduced motion), widens its band.
    // Edges in order (edge0 < edge1): reversed edges are undefined in GLSL and differ across phone GPUs.
    float rim = 1.0 - smoothstep(0.0, 0.35 * (1.0 + 1.5 * h.w * uRimWiden), abs(d - r));
    vec3 rimColor = mix(rimBase, vec3(1.0), 0.5 * h.w);
    // Dark outline just outside the rim band (the band ends at r + rimW), never inside the opening, drawn before the rim.
    float rimW = 0.35 * (1.0 + 1.5 * h.w * uRimWiden);
    float outline = (1.0 - smoothstep(0.08, 0.17, abs(d - (r + rimW)))) * step(r, d);
    vec3 under = d < r ? hole : ground;
    vec3 base = mix(under, uHoleColor, outline * 0.95);
    return mix(base, rimColor, rim * 0.9);
  }

  void main() {
    vec3 col = vColor;
    // Constant loop bound with a break at the count: unused slots never draw.
    for (int i = 0; i < ${MAX_HOLES}; i++) {
      if (i >= uHoleCount) break;
      col = paintHole(col, uHoles[i], uHoleRims[i]);
    }
    gl_FragColor = vec4(col, 1.0);
    // Match three's standard output pipeline (ACES tone map + sRGB encode) so the
    // shader ground agrees with the meshBasicMaterial rim instead of rendering dark.
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export interface HoleUniforms {
  // Index signature lets this satisfy three's `uniforms` prop type.
  [name: string]: IUniform;
  /** Per hole: x, z, radius, pulse. */
  uHoles: IUniform<Vector4[]>;
  /** Per hole: rim colour. */
  uHoleRims: IUniform<Color[]>;
  /** How many slots are in use, never above MAX_HOLES. */
  uHoleCount: IUniform<number>;
  uHoleColor: IUniform<Color>;
  /** 1 lets a stage-up pulse widen the rim band; 0 keeps the band fixed (reduced motion). */
  uRimWiden: IUniform<number>;
}

/** Uniforms seeded with the player alone at the origin; every array object is created once. */
export function makeHoleUniforms(reducedMotion = false): HoleUniforms {
  const holes = Array.from({ length: MAX_HOLES }, () => new Vector4(0, 0, 1.5, 0));
  const rims = Array.from({ length: MAX_HOLES }, () => new Color(RIM_COLOR));
  return {
    uHoles: { value: holes },
    uHoleRims: { value: rims },
    uHoleCount: { value: 1 },
    uHoleColor: { value: new Color(HOLE_COLOR) },
    uRimWiden: { value: reducedMotion ? 0 : 1 },
  };
}

/** Copy the first `count` list entries into the uniform arrays in place; the count is clamped so the arrays can never be overrun. */
export function writeHoleUniforms(uniforms: HoleUniforms, list: readonly HoleDraw[], count: number): void {
  const n = Math.max(0, Math.min(count, MAX_HOLES, list.length));
  for (let i = 0; i < n; i++) {
    const hole = list[i];
    if (!hole) continue;
    uniforms.uHoles.value[i]?.set(hole.x, hole.z, hole.radius, hole.pulse);
    uniforms.uHoleRims.value[i]?.copy(hole.rim);
  }
  uniforms.uHoleCount.value = n;
}
