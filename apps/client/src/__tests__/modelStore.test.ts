import { BoxGeometry, MeshBasicMaterial } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoadedModel } from '../models/build';

// The store keeps module state for the session, so each case imports a fresh copy.
async function freshStore() {
  vi.resetModules();
  return import('../models/store');
}

function fakeModel(id: string, defIds: string[]): LoadedModel {
  const geometries = new Map(defIds.map((d) => [d, new BoxGeometry(1, 1, 1)]));
  return { id, material: new MeshBasicMaterial(), geometries };
}

let store: Awaited<ReturnType<typeof freshStore>>;
beforeEach(async () => {
  store = await freshStore();
});

describe('model store statuses', () => {
  it('walks idle, loading, decoded, ready', () => {
    const m = fakeModel('a', ['x']);
    expect(store.statusOf('a')).toBe('idle');
    store.noteLoading('a');
    expect(store.statusOf('a')).toBe('loading');
    store.noteDecoded(m);
    expect(store.statusOf('a')).toBe('decoded');
    store.markReady(store.takeDecoded()!);
    expect(store.statusOf('a')).toBe('ready');
  });

  it('hands decoded models out oldest first, then undefined', () => {
    const [a, b] = [fakeModel('a', ['x']), fakeModel('b', ['x'])];
    store.noteDecoded(a);
    store.noteDecoded(b);
    expect(store.takeDecoded()).toBe(a);
    expect(store.takeDecoded()).toBe(b);
    expect(store.takeDecoded()).toBeUndefined();
  });

  it('keeps a failed model failed and never ready', () => {
    store.noteLoading('a');
    store.noteFailed('a');
    expect(store.statusOf('a')).toBe('failed');
    expect(store.readyModel('x', 'a')).toBeNull();
  });
});

describe('ready views', () => {
  it('serves each archetype its own fitted geometry and the shared material, the same object every call', () => {
    const m = fakeModel('a', ['x', 'y']);
    store.markReady(m);
    const view = store.readyModel('x', 'a')!;
    expect(view.geometry).toBe(m.geometries.get('x'));
    expect(view.material).toBe(m.material);
    expect(store.readyModel('x', 'a')).toBe(view);
    expect(store.readyModel('y', 'a')!.geometry).toBe(m.geometries.get('y'));
    expect(Object.isFrozen(view)).toBe(true);
  });

  it('is null for an unknown archetype, an unknown model and no model', () => {
    store.markReady(fakeModel('a', ['x']));
    expect(store.readyModel('z', 'a')).toBeNull();
    expect(store.readyModel('x', 'nope')).toBeNull();
    expect(store.readyModel('x', null)).toBeNull();
  });

  it('notifies subscribers once per markReady until they unsubscribe', () => {
    const listener = vi.fn();
    const off = store.subscribeModels(listener);
    store.markReady(fakeModel('a', ['x']));
    expect(listener).toHaveBeenCalledTimes(1);
    off();
    store.markReady(fakeModel('b', ['x']));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('never disposes a geometry or material', () => {
    const m = fakeModel('a', ['x']);
    const spies = [vi.spyOn(m.material, 'dispose'), vi.spyOn(m.geometries.get('x')!, 'dispose')];
    store.markReady(m);
    store.noteFailed('b');
    expect(spies.map((s) => s.mock.calls.length)).toEqual([0, 0]);
  });
});

describe('modelCounts', () => {
  it('counts ready and failed over the slot models', async () => {
    const { slotModelIds } = await import('../models/slots');
    const ids = slotModelIds();
    store.markReady(fakeModel(ids[0]!, ['x']));
    store.noteFailed(ids[1]!);
    expect(store.modelCounts()).toEqual({ ready: 1, failed: 1, total: ids.length });
  });
});
