import sharp from 'sharp';
import {
  TEXTURE_GAIN_MAX,
  TEXTURE_LUMA_AIM,
  TEXTURE_LUMA_MAX,
  TEXTURE_LUMA_MIN,
  TEXTURE_MAX_PASSES,
  TEXTURE_SATURATION,
  WEBP_EFFORT,
  WEBP_QUALITY,
} from './budgets.js';

export type Rgb = readonly [number, number, number];

export interface TextureResult {
  webp: Buffer;
  /** Mean sRGB luma of the encoded output, 0..1. */
  luma: number;
  /** Gain that was applied to the resized texture. */
  gain: number;
  /** Mean colour of the encoded output as #rrggbb. */
  color: string;
}

export interface TextureInput {
  png: Uint8Array;
  size: number;
  /** A non-empty reason lets a texture stay outside the luma band. */
  lumaException?: string | undefined;
  /** Colour intensity multiplier for this row: 1 keeps the colour, 0 is grey. Default TEXTURE_SATURATION. */
  saturation?: number | undefined;
}

/** Mean sRGB luma (0..1) from 0..255 channel means. */
export function lumaOf(means: Rgb): number {
  return (0.2126 * means[0] + 0.7152 * means[1] + 0.0722 * means[2]) / 255;
}

/** Brightening gain: 1 at or above the floor, else floor / luma, capped. */
export function lumaGain(luma: number): number {
  if (!(luma > 0)) return Number.isNaN(luma) ? 1 : TEXTURE_GAIN_MAX;
  if (luma >= TEXTURE_LUMA_MIN) return 1;
  return Math.min(TEXTURE_GAIN_MAX, TEXTURE_LUMA_MIN / luma);
}

async function channelMeans(image: Uint8Array | Buffer): Promise<Rgb> {
  const { channels } = await sharp(image).removeAlpha().stats();
  return [channels[0]?.mean ?? 0, channels[1]?.mean ?? 0, channels[2]?.mean ?? 0];
}

function toHex(means: Rgb): string {
  const part = (v: number): string => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${part(means[0])}${part(means[1])}${part(means[2])}`;
}

function encode(resized: Buffer, gain: number, saturation: number): Promise<Buffer> {
  return sharp(resized)
    .linear(gain, 0)
    .modulate({ saturation })
    .webp({ quality: WEBP_QUALITY, effort: WEBP_EFFORT })
    .toBuffer();
}

async function measure(webp: Buffer): Promise<{ luma: number; color: string }> {
  const means = await channelMeans(webp);
  return { luma: lumaOf(means), color: toHex(means) };
}

interface Encoded {
  webp: Buffer;
  gain: number;
  luma: number;
  color: string;
}

/**
 * Raise the gain until the encoded output reaches the luma floor or the gain cap. The aim sits a little above the
 * floor so WebP re-quantisation and channel clipping cannot leave the result just under it.
 */
async function brighten(resized: Buffer, start: number, saturation: number): Promise<Encoded> {
  let gain = start;
  let webp = await encode(resized, gain, saturation);
  let seen = await measure(webp);
  for (let pass = 1; pass < TEXTURE_MAX_PASSES; pass++) {
    if (seen.luma >= TEXTURE_LUMA_MIN || gain >= TEXTURE_GAIN_MAX) break;
    gain = Math.min(TEXTURE_GAIN_MAX, gain * ((TEXTURE_LUMA_MIN * TEXTURE_LUMA_AIM) / Math.max(seen.luma, 1e-3)));
    webp = await encode(resized, gain, saturation);
    seen = await measure(webp);
  }
  return { webp, gain, ...seen };
}

/** Resize, brighten, set the saturation (the row's, else the pipeline default) and encode a base colour texture as WebP. */
export async function processTexture(input: TextureInput): Promise<TextureResult> {
  const resized = await sharp(input.png)
    .resize(input.size, input.size, { kernel: 'lanczos3', fit: 'fill' })
    .removeAlpha()
    .png()
    .toBuffer();
  const start = lumaGain(lumaOf(await channelMeans(resized)));
  const out = await brighten(resized, start, input.saturation ?? TEXTURE_SATURATION);
  assertLumaBand(out.luma, input.lumaException);
  return out;
}

function assertLumaBand(luma: number, exception: string | undefined): void {
  if (exception) return;
  if (luma > TEXTURE_LUMA_MAX) throw new Error(`texture luma ${luma.toFixed(3)} is above ${TEXTURE_LUMA_MAX}; add a lumaException with a reason`);
  if (luma < TEXTURE_LUMA_MIN) throw new Error(`texture luma ${luma.toFixed(3)} is below ${TEXTURE_LUMA_MIN} at the gain cap; add a lumaException with a reason`);
}
