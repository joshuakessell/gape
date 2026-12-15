import { Color, type IUniform, Vector2 } from 'three';

// A flat ground plane with the hole drawn as a shader cutout: a dark radial
// interior, a bright rim ring, and a faint world-space grid. This is purely
// visual — the real swallow math lives in @gape/shared. No CSG / boolean geo.

/** The rim colour, shared by the ground shader's rim ring and the raised lip mesh. */
export const RIM_COLOR = '#e7d9a8';

export const holeVertexShader = /* glsl */ `
  varying vec2 vWorldXZ;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldXZ = wp.xz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const holeFragmentShader = /* glsl */ `
  uniform vec2 uHoleCenter;
  uniform float uHoleRadius;
  uniform vec3 uGroundColor;
  uniform vec3 uRimColor;
  uniform vec3 uHoleColor;
  uniform float uPulse;
  uniform float uRimWiden;
  varying vec2 vWorldXZ;

  float gridFactor(vec2 p) {
    vec2 grid = abs(fract(p * 0.25 - 0.5) - 0.5) / fwidth(p * 0.25);
    return 1.0 - min(min(grid.x, grid.y), 1.0);
  }

  void main() {
    float d = distance(vWorldXZ, uHoleCenter);
    float r = max(uHoleRadius, 0.0001);
    vec3 ground = mix(uGroundColor, uGroundColor + 0.06, gridFactor(vWorldXZ));
    vec3 hole = mix(vec3(0.0), uHoleColor, smoothstep(0.0, r, d));
    // A stage-up pulse brightens the rim toward white and, unless uRimWiden is 0 (reduced motion), widens its band.
    // Edges in order (edge0 < edge1): reversed edges are undefined in GLSL and differ across phone GPUs.
    float rim = 1.0 - smoothstep(0.0, 0.35 * (1.0 + 1.5 * uPulse * uRimWiden), abs(d - r));
    vec3 rimColor = mix(uRimColor, vec3(1.0), 0.5 * uPulse);
    vec3 col = mix(d < r ? hole : ground, rimColor, rim * 0.9);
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
  uHoleCenter: IUniform<Vector2>;
  uHoleRadius: IUniform<number>;
  uGroundColor: IUniform<Color>;
  uRimColor: IUniform<Color>;
  uHoleColor: IUniform<Color>;
  uPulse: IUniform<number>;
  /** 1 lets a stage-up pulse widen the rim band; 0 keeps the band fixed (reduced motion). */
  uRimWiden: IUniform<number>;
}

export function makeHoleUniforms(reducedMotion = false): HoleUniforms {
  return {
    uHoleCenter: { value: new Vector2(0, 0) },
    uHoleRadius: { value: 1.5 },
    uGroundColor: { value: new Color('#3a7d44') },
    uRimColor: { value: new Color(RIM_COLOR) },
    uHoleColor: { value: new Color('#11161f') },
    uPulse: { value: 0 },
    uRimWiden: { value: reducedMotion ? 0 : 1 },
  };
}
