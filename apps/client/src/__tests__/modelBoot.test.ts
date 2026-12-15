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
  const [boot, store, slots] = await Promise.all([import('../game/modelBoot'), import('../models/store'), import('../models/slots')]);
  return { boot, store, ids: slots.slotModelIds() };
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

  it.each([true, false])('loads every slot model once when physics settles %s, all ending ready', async (ok) => {
    ensurePhysics.mockResolvedValue(ok);
    const { boot, store, ids } = await fresh();
    await boot.bootAssets(loadModel);
    await settle();
    expect(loadModel).toHaveBeenCalledTimes(ids.length);
    expect(ids.every((id) => store.statusOf(id) === 'ready')).toBe(true);
  });

  it('marks a model whose load rejects failed and still readies the others', async () => {
    ensurePhysics.mockResolvedValue(true);
    const { boot, store, ids } = await fresh();
    loadModel.mockImplementation((entry) => (entry.id === ids[0] ? Promise.reject(new Error('corrupt')) : Promise.resolve(fake(entry.id))));
    await boot.bootAssets(loadModel);
    await settle();
    expect(store.statusOf(ids[0]!)).toBe('failed');
    expect(ids.slice(1).every((id) => store.statusOf(id) === 'ready')).toBe(true);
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
