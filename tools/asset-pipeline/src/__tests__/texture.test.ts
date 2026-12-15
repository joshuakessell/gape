import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { lumaGain, lumaOf, processTexture } from '../texture.js';

describe('lumaGain', () => {
  it.each([
    [0.3, 1],
    [0.5, 1],
    [0.25, 1.2],
    [0.15, 1.6],
    [0, 1.6],
    [Number.NaN, 1],
  ])('luma %s gives gain %s', (luma, gain) => {
    expect(lumaGain(luma)).toBeCloseTo(gain, 6);
  });
});

describe('lumaOf', () => {
  it('weighs the sRGB channels by Rec. 709', () => {
    expect(lumaOf([255, 255, 255])).toBeCloseTo(1, 6);
    expect(lumaOf([0, 0, 0])).toBe(0);
    expect(lumaOf([0, 255, 0])).toBeCloseTo(0.7152, 6);
  });
});

function flat(grey: number): Promise<Uint8Array> {
  return sharp({ create: { width: 32, height: 32, channels: 3, background: { r: grey, g: grey, b: grey } } }).png().toBuffer();
}

describe('processTexture', () => {
  it('encodes WebP at the requested size and records the measured luma', async () => {
    const out = await processTexture({ png: await flat(128), size: 128 });
    expect((await sharp(out.webp).metadata()).format).toBe('webp');
    expect((await sharp(out.webp).metadata()).width).toBe(128);
    expect(out.gain).toBe(1);
    expect(out.color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('fails a texture that stays under the floor at the cap, unless the row has a reason', async () => {
    const png = await flat(25);
    await expect(processTexture({ png, size: 64 })).rejects.toThrow(/lumaException/);
    const out = await processTexture({ png, size: 64, lumaException: 'darkest texture' });
    expect(out.gain).toBe(1.6);
    expect(out.luma).toBeLessThan(0.3);
  });

  it.each([
    [{ r: 70, g: 70, b: 70 }],
    [{ r: 110, g: 50, b: 50 }],
    [{ r: 40, g: 60, b: 90 }],
    [{ r: 120, g: 40, b: 40 }],
  ])('keeps brightening until the floor is reached when the gain cap allows it (%j)', async (background) => {
    const png = await sharp({ create: { width: 32, height: 32, channels: 3, background } }).png().toBuffer();
    const out = await processTexture({ png, size: 64 });
    expect(out.luma).toBeGreaterThanOrEqual(0.3);
    expect(out.gain).toBeLessThanOrEqual(1.6);
  });

  it('never brightens above the ceiling and fails a texture that starts there', async () => {
    await expect(processTexture({ png: await flat(250), size: 64 })).rejects.toThrow(/above/);
  });

  it('desaturates with the row saturation and keeps the default colour intensity without one', async () => {
    const png = await sharp({ create: { width: 32, height: 32, channels: 3, background: { r: 254, g: 0, b: 37 } } }).png().toBuffer();
    const spread = (hex: string): number => {
      const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      return Math.max(...ch) - Math.min(...ch);
    };
    const normal = await processTexture({ png, size: 64, lumaException: 'test' });
    const grey = await processTexture({ png, size: 64, lumaException: 'test', saturation: 0 });
    const stone = await processTexture({ png, size: 64, lumaException: 'test', saturation: 0.15 });
    expect(spread(grey.color)).toBeLessThanOrEqual(4);
    expect(spread(normal.color)).toBeGreaterThan(150);
    expect(spread(stone.color)).toBeGreaterThan(spread(grey.color));
    expect(spread(stone.color)).toBeLessThan(spread(normal.color) / 3);
  });
});
