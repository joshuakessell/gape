// Class budgets, texture rules and size ceilings for the asset pipeline.
// Ceilings come from 05-CONTEXT; defaults are the recommended "S" values from 05-RESEARCH.

export type ClassName = 'small' | 'medium' | 'large' | 'huge' | 'tower';

export interface ClassBudget {
  /** Default triangle target for a row that sets no `tris`. */
  tris: number;
  /** Hard triangle ceiling; a row's `tris` override may not exceed it. */
  trisMax: number;
  /** Default texture edge in pixels. */
  tex: number;
  /** Ceiling on one output file, in bytes. */
  bytesMax: number;
}

export const CLASS_BUDGETS: Readonly<Record<ClassName, ClassBudget>> = {
  small: { tris: 300, trisMax: 600, tex: 256, bytesMax: 48_000 },
  medium: { tris: 700, trisMax: 1_200, tex: 256, bytesMax: 80_000 },
  large: { tris: 1_400, trisMax: 2_500, tex: 512, bytesMax: 160_000 },
  huge: { tris: 2_200, trisMax: 4_000, tex: 512, bytesMax: 200_000 },
  tower: { tris: 3_200, trisMax: 6_000, tex: 512, bytesMax: 256_000 },
};

export const CLASS_NAMES = Object.keys(CLASS_BUDGETS) as ClassName[];

/** Allowed `tex` overrides. */
export const TEX_SIZES: readonly number[] = [128, 256, 512];

/** Allowed baked yaw rotations in degrees. */
export const YAWS: readonly number[] = [0, 90, 180, 270];

// UI-SPEC "Texture normalisation".
export const TEXTURE_LUMA_MIN = 0.3;
export const TEXTURE_LUMA_MAX = 0.85;
export const TEXTURE_GAIN_MAX = 1.6;
export const TEXTURE_SATURATION = 1.15;
/** Aim this far above the luma floor, so quantisation noise cannot leave the result just under it. */
export const TEXTURE_LUMA_AIM = 1.03;
export const TEXTURE_MAX_PASSES = 8;

export const WEBP_QUALITY = 80;
export const WEBP_EFFORT = 6;

/** Whole-set output budget (05-CONTEXT). */
export const TOTAL_BYTES_MAX = 8_000_000;
export const MEAN_BYTES_MAX = 100_000;

/** Weights for [nx, ny, nz, u, v] in attribute-aware simplification. */
export const SIMPLIFY_WEIGHTS: readonly number[] = [0.5, 0.5, 0.5, 1, 1];

/** The base of the `base` anchor: the bottom fraction of the model's height. */
export const BASE_ANCHOR_FRACTION = 0.06;

/** Bumped when the conversion recipe changes, so every model is reconverted. */
export const PIPELINE_VERSION = 1;
