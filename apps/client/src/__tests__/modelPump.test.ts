import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoadedModel } from '../models/build';

const fake = (id: string): LoadedModel => ({ id, material: {} as LoadedModel['material'], geometries: new Map() });

async function fresh() {
  vi.resetModules();
  const [pump, store] = await Promise.all([import('../models/pump'), import('../models/store')]);
  return { pump, store };
}

beforeEach(() => vi.resetModules());

describe('pumpOnce', () => {
  it('returns false and uploads nothing when nothing is decoded', async () => {
    const { pump } = await fresh();
    const upload = vi.fn();
    expect(pump.pumpOnce(upload)).toBe(false);
    expect(upload).not.toHaveBeenCalled();
  });

  it('uploads and readies only the oldest model per call, upload first', async () => {
    const { pump, store } = await fresh();
    const order: string[] = [];
    store.noteDecoded(fake('a'));
    store.noteDecoded(fake('b'));
    const upload = vi.fn((m: LoadedModel) => order.push(`upload ${m.id} ${store.statusOf(m.id)}`));
    expect(pump.pumpOnce(upload)).toBe(true);
    expect(order).toEqual(['upload a decoded']);
    expect(store.statusOf('a')).toBe('ready');
    expect(store.statusOf('b')).toBe('decoded');
    expect(pump.pumpOnce(upload)).toBe(true);
    expect(store.statusOf('b')).toBe('ready');
    expect(pump.pumpOnce(upload)).toBe(false);
  });

  it('marks a model failed, not stuck decoded, when its upload throws, and carries on with the next one', async () => {
    const { pump, store } = await fresh();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    store.noteDecoded(fake('a'));
    store.noteDecoded(fake('b'));
    const upload = vi.fn((m: LoadedModel) => {
      if (m.id === 'a') throw new Error('context lost');
    });
    expect(pump.pumpOnce(upload)).toBe(true);
    expect(store.statusOf('a')).toBe('failed');
    expect(store.readyModel('any', 'a')).toBeNull();
    expect(warn).toHaveBeenCalledOnce();
    expect(pump.pumpOnce(upload)).toBe(true);
    expect(store.statusOf('b')).toBe('ready');
    expect(pump.pumpOnce(upload)).toBe(false);
    warn.mockRestore();
  });
});
