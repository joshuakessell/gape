import { describe, expect, it } from 'vitest';
import { canUseWebGL } from '../ui/webgl';

function fakeDoc(getContext: (kind: string) => unknown): Pick<Document, 'createElement'> {
  return { createElement: () => ({ getContext }) } as unknown as Pick<Document, 'createElement'>;
}

describe('canUseWebGL', () => {
  it('is true with WebGL 2', () => {
    expect(canUseWebGL(fakeDoc((k) => (k === 'webgl2' ? {} : null)))).toBe(true);
  });

  it('falls back to WebGL 1', () => {
    expect(canUseWebGL(fakeDoc((k) => (k === 'webgl' ? {} : null)))).toBe(true);
  });

  it('is false when neither context exists', () => {
    expect(canUseWebGL(fakeDoc(() => null))).toBe(false);
  });

  it('is false when the probe throws', () => {
    expect(
      canUseWebGL(
        fakeDoc(() => {
          throw new Error('blocked');
        }),
      ),
    ).toBe(false);
  });
});
