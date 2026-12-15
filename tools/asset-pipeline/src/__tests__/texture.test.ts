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

  it('never brightens above the ceiling and fails a texture that starts there', async () => {
    await expect(processTexture({ png: await flat(250), size: 64 })).rejects.toThrow(/above/);
  });
});
