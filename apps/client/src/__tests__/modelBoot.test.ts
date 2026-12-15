import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ModelEntry } from '../content/models';
import type { LoadedModel } from '../models/build';

type ModelLoader = (entry: ModelEntry) => Promise<LoadedModel>;

const ensurePhysics = vi.fn<() => Promise<boolean>>();
const loadModel = vi.fn<ModelLoader>();

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const fake = (id: string): LoadedModel => ({ id, material: {} as LoadedModel['material'], geometries: new Map() });

async function fresh() {
  vi.resetModules();
  vi.doMock('../game/physicsBoot', () => ({ ensurePhysics: () => ensurePhysics() }));
  const [boot, store, slots, pump, order] = await Promise.all([
    import('../game/modelBoot'),
    import('../models/store'),
    import('../models/slots'),
    import('../models/pump'),
    import('../models/order'),
  ]);
  return { boot, store, pump, ids: slots.slotModelIds(), order, slots };
}

beforeEach(() => {
  ensurePhysics.mockReset();
  loadModel.mockReset();
  loadModel.mockImplementation((entry) => Promise.resolve(fake(entry.id)));
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('bootAssets', () => {
  it('asks for physics first and loads no model until it settles', async () => {
    let release!: (ok: boolean) => void;
    ensurePhysics.mockReturnValue(new Promise<boolean>((r) => (release = r)));
    const { boot } = await fresh();
    const done = boot.bootAssets(loadModel);
    await settle();
    expect(ensurePhysics).toHaveBeenCalledTimes(1);
    expect(loadModel).not.toHaveBeenCalled();
    release(true);
    await done;
    await settle();
    expect(loadModel).toHaveBeenCalled();
  });

  it.each([true, false])('loads every slot model once when physics settles %s, all ending decoded until the pump runs', async (ok) => {
    ensurePhysics.mockResolvedValue(ok);
    const { boot, store, pump, ids } = await fresh();
    await boot.bootAssets(loadModel);
    await settle();
    expect(loadModel).toHaveBeenCalledTimes(ids.length);
    expect(ids.every((id) => store.statusOf(id) === 'decoded')).toBe(true);
    while (pump.pumpOnce(() => undefined)) {
      // one per call
    }
    expect(ids.every((id) => store.statusOf(id) === 'ready')).toBe(true);
  });

  it('asks for models in load order with no more than 6 pending at once', async () => {
    ensurePhysics.mockResolvedValue(true);
    const { boot, ids, order, slots } = await fresh();
    const release: (() => void)[] = [];
    let pending = 0;
    let peak = 0;
    const requested: string[] = [];
    loadModel.mockImplementation((entry) => {
      requested.push(entry.id);
      peak = Math.max(peak, ++pending);
      return new Promise((resolve) => release.push(() => { pending--; resolve(fake(entry.id)); }));
    });
    await boot.bootAssets(loadModel);
    await settle();
    while (release.length > 0) {
      release.shift()!();
      await settle();
    }
    const { MODELS } = await import('../content/models');
    const wanted = new Set(ids);
    const expected = order.loadOrder(MODELS.filter((m) => wanted.has(m.id)), order.nearestByModel(slots.SLOTS, order.PLAYER_SPAWN));
    expect(requested).toEqual(expected);
    expect(peak).toBeLessThanOrEqual(6);
  });

  it('marks a model whose load rejects twice failed and still loads the others', async () => {
    ensurePhysics.mockResolvedValue(true);
    const { boot, store, ids } = await fresh();
    loadModel.mockImplementation((entry) => (entry.id === ids[0] ? Promise.reject(new Error('corrupt')) : Promise.resolve(fake(entry.id))));
    await boot.bootAssets(loadModel);
    await settle();
    expect(store.statusOf(ids[0]!)).toBe('failed');
    expect(ids.slice(1).every((id) => store.statusOf(id) === 'decoded')).toBe(true);
    expect(console.warn).toHaveBeenCalledTimes(1);
  });

  it('starts each model at most once however often it is called', async () => {
    ensurePhysics.mockResolvedValue(true);
    const { boot, ids } = await fresh();
    await boot.bootAssets(loadModel);
    await boot.bootAssets(loadModel);
    boot.startModels(loadModel);
    await settle();
    expect(loadModel).toHaveBeenCalledTimes(ids.length);
  });
});
